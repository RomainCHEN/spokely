"""Signal measures for scripts/eval-concordance.ts: energy, F0 and silence, numpy only.

No ASR, no librosa/parselmouth. ffmpeg decodes the clip (decoding only).

Commands (run with .tmp/asr-venv/bin/python, which has numpy):

  analyze  --audio clip.mp3 --spec spec.json --out features.json [--track track.json]
      spec.json: {"words": [{"k": id, "start": s, "end": s}],
                  "gaps":  [{"a": id, "b": id}],          # adjacent words
                  "groups": [{"g": id, "words": [id...], "nucleus": id}]}
      Writes per-word, per-gap and per-group measures plus clip statistics.
      --track also writes the frame tracks (rms dB, F0 Hz) for plotting.

  selftest --out selftest.json
      Pitch tracker error on generated signals.

  plot     --audio clip.mp3 --track track.json --out plot.png [--spec spec.json]
      Waveform, energy and F0 to a PNG. Needs matplotlib (system python3).

Frame grid: 25 ms window, 10 ms hop. Frame i is centred at i * 0.01 + 0.0125 s.
"""

from __future__ import annotations

import argparse
import json
import subprocess

import numpy as np

SR = 16000
HOP = 160
WIN = 400
HOP_S = HOP / SR
FRAME_CENTER_S = (WIN / 2) / SR

# Silence: frames more than SILENCE_BELOW_P95_DB under the clip's 95th-percentile
# frame level. MiMo clips sit near -14 dB at p95 and -75 dB or lower in pauses,
# so the threshold lands near -44 dB; soft fricatives stay above it.
SILENCE_BELOW_P95_DB = 30.0

F_MIN = 60.0
F_MAX = 450.0
YIN_WINDOW = 512
YIN_THRESHOLD = 0.15
YIN_VOICED_MAX = 0.30
TAIL_S = 0.25
TAIL_MIN_FRAMES = 8
TAIL_MAX_GAP_FRAMES = 3
CREAK_ST = 10.0


def theil_sen(times: np.ndarray, values: np.ndarray) -> float:
    """Median of pairwise slopes; one octave glitch cannot move it."""
    slopes = []
    for i in range(len(times)):
        for j in range(i + 1, len(times)):
            dt = times[j] - times[i]
            if dt >= 0.03:
                slopes.append((values[j] - values[i]) / dt)
    return float(np.median(slopes)) if slopes else 0.0


def decode(path: str) -> np.ndarray:
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"],
        capture_output=True,
        check=True,
    ).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def frame_db(x: np.ndarray) -> np.ndarray:
    n = 1 + (len(x) - WIN) // HOP
    idx = np.arange(WIN)[None, :] + HOP * np.arange(n)[:, None]
    rms = np.sqrt((x[idx] ** 2).mean(axis=1) + 1e-12)
    return 20.0 * np.log10(rms)


def frame_time(i: np.ndarray | int) -> np.ndarray | float:
    return np.asarray(i) * HOP_S + FRAME_CENTER_S


def yin(x: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """F0 (Hz) and CMNDF minimum per hop, by YIN (de Cheveigne and Kawahara 2002).

    The difference function d(tau) = sum_j (x_j - x_{j+tau})^2 over a 512-sample
    window is computed for every frame at once through FFT cross-correlation.
    Returns (f0, dmin); f0 is 0 where no period was found.
    """
    tau_min = int(SR / F_MAX)
    tau_max = int(SR / F_MIN)
    length = YIN_WINDOW + tau_max + 1
    n = 1 + (len(x) - length) // HOP
    if n <= 0:
        return np.zeros(0), np.ones(0)
    frames = np.lib.stride_tricks.sliding_window_view(x, length)[::HOP][:n]
    head = frames[:, :YIN_WINDOW]
    nfft = 1 << int(np.ceil(np.log2(length + YIN_WINDOW)))
    cross = np.fft.irfft(np.conj(np.fft.rfft(head, nfft, axis=1)) * np.fft.rfft(frames, nfft, axis=1), nfft, axis=1)
    cross = cross[:, : tau_max + 1]
    sq = frames**2
    cs = np.concatenate([np.zeros((n, 1)), np.cumsum(sq, axis=1)], axis=1)
    e0 = cs[:, YIN_WINDOW][:, None]
    taus = np.arange(tau_max + 1)
    etau = cs[:, YIN_WINDOW + taus] - cs[:, taus]
    d = e0 + etau - 2.0 * cross
    d[:, 0] = 0.0
    d = np.maximum(d, 0.0)
    csum = np.cumsum(d[:, 1:], axis=1)
    cmndf = np.ones_like(d)
    cmndf[:, 1:] = d[:, 1:] * taus[1:][None, :] / np.maximum(csum, 1e-12)

    f0 = np.zeros(n)
    dmin = np.ones(n)
    for i in range(n):
        c = cmndf[i]
        seg = c[tau_min : tau_max + 1]
        below = np.nonzero(seg < YIN_THRESHOLD)[0]
        if len(below):
            t = below[0]
            while t + 1 < len(seg) and seg[t + 1] < seg[t]:
                t += 1
        else:
            # No dip under the threshold (noisy frame): take the shortest period whose
            # dip is within 0.08 of the deepest one, so a noisy 2*tau does not win.
            deepest = float(seg.min())
            interior = np.nonzero((seg[1:-1] <= seg[:-2]) & (seg[1:-1] <= seg[2:]) & (seg[1:-1] <= deepest + 0.08))[0]
            t = int(interior[0]) + 1 if len(interior) else int(np.argmin(seg))
        tau = t + tau_min
        dmin[i] = c[tau]
        if 1 <= tau < tau_max:
            a, b, g = c[tau - 1], c[tau], c[tau + 1]
            denom = a - 2.0 * b + g
            shift = 0.0 if abs(denom) < 1e-12 else 0.5 * (a - g) / denom
            f0[i] = SR / (tau + shift)
        else:
            f0[i] = SR / tau
    return f0, dmin


def pad_to_frames(values: np.ndarray, n_frames: int, fill: float) -> np.ndarray:
    """YIN frames start at hop multiples; energy frames are centred 12.5 ms later.

    A YIN frame spans YIN_WINDOW + tau_max samples; its pitch belongs to its first
    YIN_WINDOW samples, centred at start + YIN_WINDOW / 2. Shift so index i refers
    to the energy frame i (centre i * hop + WIN / 2).
    """
    shift = int(round((YIN_WINDOW / 2 - WIN / 2) / HOP))
    out = np.full(n_frames, fill, dtype=float)
    src = values
    for i in range(n_frames):
        j = i - shift
        if 0 <= j < len(src):
            out[i] = src[j]
    return out


def median_filter(a: np.ndarray, width: int) -> np.ndarray:
    pad = width // 2
    padded = np.pad(a, pad, mode="edge")
    return np.median(np.lib.stride_tricks.sliding_window_view(padded, width), axis=1)


def clean_f0(f0: np.ndarray, voiced: np.ndarray) -> np.ndarray:
    """Octave-jump repair and 5-frame median inside each voiced run; runs under 4 frames drop."""
    f0 = f0.copy()
    f0[~voiced] = 0.0
    i = 0
    n = len(f0)
    while i < n:
        if not voiced[i]:
            i += 1
            continue
        j = i
        while j < n and voiced[j]:
            j += 1
        if j - i < 4:
            f0[i:j] = 0.0
        else:
            run = f0[i:j]
            st = 12.0 * np.log2(run)
            for k in range(1, len(run)):
                jump = st[k] - st[k - 1]
                if abs(jump) > 6.0:
                    candidates = [st[k], st[k] - 12.0, st[k] + 12.0]
                    best = min(candidates, key=lambda c: abs(c - st[k - 1]))
                    st[k] = best
            st = median_filter(st, 5)
            f0[i:j] = 2.0 ** (st / 12.0)
        i = j
    return f0


def track(x: np.ndarray) -> dict:
    db = frame_db(x)
    n = len(db)
    raw_f0, dmin = yin(x)
    f0 = pad_to_frames(raw_f0, n, 0.0)
    dm = pad_to_frames(dmin, n, 1.0)
    p95 = float(np.percentile(db, 95))
    threshold = p95 - SILENCE_BELOW_P95_DB
    voiced = (dm < YIN_VOICED_MAX) & (db > threshold) & (f0 >= F_MIN) & (f0 <= F_MAX)
    f0 = clean_f0(f0, voiced)
    voiced = f0 > 0
    if voiced.any():
        # Creak and octave-down errors at phrase ends sit near 80 Hz in a 215 Hz voice
        # and give slopes of -20 st; frames more than CREAK_ST below the clip median
        # are treated as unvoiced.
        floor = float(np.median(f0[voiced])) * 2.0 ** (-CREAK_ST / 12.0)
        f0[f0 < floor] = 0.0
        voiced = f0 > 0
    return {"db": db, "f0": f0, "voiced": voiced, "threshold_db": threshold, "p95_db": p95}


def to_st(f0: np.ndarray, ref: float) -> np.ndarray:
    return 12.0 * np.log2(f0 / ref)


def frame_range(start: float, end: float, n: int) -> tuple[int, int]:
    """Half-open frame index range whose centres lie in [start, end]."""
    lo = int(np.ceil((start - FRAME_CENTER_S) / HOP_S))
    hi = int(np.floor((end - FRAME_CENTER_S) / HOP_S)) + 1
    return max(lo, 0), min(max(hi, 0), n)


def longest_run(mask: np.ndarray) -> tuple[int, int]:
    """(start index, length) of the longest True run; length 0 when none."""
    best = (0, 0)
    i = 0
    n = len(mask)
    while i < n:
        if not mask[i]:
            i += 1
            continue
        j = i
        while j < n and mask[j]:
            j += 1
        if j - i > best[1]:
            best = (i, j - i)
        i = j
    return best


def jsonable(value):
    """NaN is not JSON: a measure that does not exist (no voiced frame in a word) becomes null."""
    if isinstance(value, dict):
        return {k: jsonable(v) for k, v in value.items()}
    if isinstance(value, list):
        return [jsonable(v) for v in value]
    if isinstance(value, float) and value != value:
        return None
    return value


def analyze(audio: str, spec: dict) -> tuple[dict, dict]:
    x = decode(audio)
    t = track(x)
    db, f0, voiced = t["db"], t["f0"], t["voiced"]
    n = len(db)
    threshold = t["threshold_db"]
    silent = db < threshold
    median_f0 = float(np.median(f0[voiced])) if voiced.any() else 0.0
    st = np.zeros(n)
    if median_f0 > 0:
        st[voiced] = to_st(f0[voiced], median_f0)

    words = {w["k"]: w for w in spec["words"]}
    out_words = {}
    for k, w in words.items():
        lo, hi = frame_range(w["start"], w["end"], n)
        sl = slice(lo, hi)
        active = np.nonzero(~silent[sl])[0]
        if len(active):
            a0, a1 = lo + int(active[0]), lo + int(active[-1])
            act = slice(a0, a1 + 1)
            active_dur = (a1 - a0 + 1) * HOP_S
            rms_db = float(db[act].mean())
            rms_peak = float(db[act].max())
        else:
            active_dur = 0.0
            rms_db = float("nan")
            rms_peak = float("nan")
        v = voiced[sl]
        f0_peak = float(st[sl][v].max()) if v.any() else float("nan")
        out_words[str(k)] = {
            "start": w["start"],
            "end": w["end"],
            "active_dur": active_dur,
            "rms_db": rms_db,
            "rms_peak_db": rms_peak,
            "f0_peak_st": f0_peak,
            "voiced_frac": float(v.mean()) if len(v) else 0.0,
        }

    # F0 against the group's own declination line: pitch falls over a phrase, so a
    # raw peak favours the first word. The residual of each voiced frame from a
    # robust line through the group's voiced frames removes that trend.
    for group in spec["groups"]:
        members = [words[k] for k in group["words"]]
        lo, hi = frame_range(members[0]["start"], members[-1]["end"], n)
        frames = np.arange(lo, hi)
        frames = frames[voiced[lo:hi]]
        for k in group["words"]:
            out_words[str(k)]["f0_resid_st"] = float("nan")
        if len(frames) < TAIL_MIN_FRAMES:
            continue
        times = frame_time(frames)
        slope = theil_sen(times, st[frames])
        intercept = float(np.median(st[frames] - slope * times))
        for k in group["words"]:
            w = words[k]
            wlo, whi = frame_range(w["start"], w["end"], n)
            wf = np.arange(wlo, whi)
            wf = wf[voiced[wlo:whi]]
            if len(wf):
                out_words[str(k)]["f0_resid_st"] = float((st[wf] - (slope * frame_time(wf) + intercept)).max())

    out_gaps = []
    for gap in spec["gaps"]:
        a, b = words[gap["a"]], words[gap["b"]]
        start = (a["start"] + a["end"]) / 2.0
        end = (b["start"] + b["end"]) / 2.0
        lo, hi = frame_range(start, end, n)
        run_start, run_len = longest_run(silent[lo:hi])
        out_gaps.append(
            {
                "a": gap["a"],
                "b": gap["b"],
                "silence_s": run_len * HOP_S,
                "silence_start": float(frame_time(lo + run_start) - HOP_S / 2) if run_len else None,
                "whisper_gap_s": b["start"] - a["end"],
                "min_db": float(db[lo:hi].min()) if hi > lo else None,
            }
        )

    out_groups = []
    for group in spec["groups"]:
        members = [words[k] for k in group["words"]]
        last = members[-1]
        lo, hi = frame_range(last["start"], last["end"] + 0.12, n)
        idx = np.nonzero(voiced[lo:hi])[0]
        row = {"g": group["g"], "tail_slope_st": None, "tail_frames": 0, "nucleus_to_end_st": None, "end_f0_st": None}
        if len(idx) and median_f0 > 0:
            last_frame = lo + int(idx[-1])
            # The last voiced 250 ms of the final voiced stretch: unvoiced gaps over
            # 30 ms end the stretch, so the slope never spans two syllables' pitch.
            picked = [last_frame]
            gap = 0
            i = last_frame - 1
            while i >= 0 and frame_time(last_frame) - frame_time(i) <= TAIL_S:
                if voiced[i]:
                    picked.append(i)
                    gap = 0
                else:
                    gap += 1
                    if gap > TAIL_MAX_GAP_FRAMES:
                        break
                i -= 1
            sel = np.array(picked[::-1])
            row["tail_frames"] = int(len(sel))
            end_tail = sel[-min(5, len(sel)) :]
            row["end_f0_st"] = float(np.median(st[end_tail]))
            if len(sel) >= TAIL_MIN_FRAMES:
                row["tail_slope_st"] = theil_sen(frame_time(sel), st[sel]) * TAIL_S
            nuc = out_words.get(str(group.get("nucleus")))
            if nuc is not None and not np.isnan(nuc["f0_peak_st"]):
                row["nucleus_to_end_st"] = row["end_f0_st"] - nuc["f0_peak_st"]
        out_groups.append(row)

    clip = {
        "duration_s": len(x) / SR,
        "median_f0_hz": median_f0,
        "voiced_frac": float(voiced.mean()),
        "threshold_db": threshold,
        "p95_db": t["p95_db"],
    }
    features = jsonable({"clip": clip, "words": out_words, "gaps": out_gaps, "groups": out_groups})
    tracks = {"hop_s": HOP_S, "center_offset_s": FRAME_CENTER_S, "db": db.round(2).tolist(), "f0": f0.round(2).tolist()}
    return features, tracks


# ---------------------------------------------------------------- self test


def harmonic(freq_hz: np.ndarray, amp: np.ndarray, harmonics: int = 12) -> np.ndarray:
    phase = 2.0 * np.pi * np.cumsum(freq_hz) / SR
    sig = np.zeros_like(freq_hz)
    for h in range(1, harmonics + 1):
        sig += np.sin(h * phase) / h
    return sig * amp


def prominence_control(out: str) -> list[dict]:
    """Five synthetic words, the third accented (+4 st, +6 dB, 1.5x longer), under a falling
    baseline; word spans carry +-80 ms of edge error like Whisper's. Each per-word measure
    must rank the accented word first."""
    import wave

    rng = np.random.default_rng(11)
    gap = 0.15
    durations = [0.30, 0.30, 0.45, 0.30, 0.30]
    spans = []
    pieces = [np.zeros(int(0.2 * SR))]
    t0 = 0.2
    for i, dur in enumerate(durations):
        n = int(dur * SR)
        t = np.arange(n) / SR
        base_st = -1.0 * i
        accent_st = 4.0 if i == 2 else 0.0
        contour = base_st + accent_st * np.sin(np.pi * t / dur) ** 2
        freq = 200.0 * 2.0 ** (contour / 12.0)
        amp = 0.2 * (2.0 if i == 2 else 1.0) * np.sin(np.pi * t / dur) ** 0.5
        pieces.append(harmonic(freq, amp) + rng.normal(0, 0.0005, n))
        spans.append((t0, t0 + dur))
        pieces.append(rng.normal(0, 0.0005, int(gap * SR)))
        t0 += dur + gap
    signal = np.concatenate(pieces)
    path = out.replace(".json", "-control.wav")
    pcm = (np.clip(signal, -1, 1) * 32767).astype(np.int16)
    with wave.open(path, "wb") as fh:
        fh.setnchannels(1)
        fh.setsampwidth(2)
        fh.setframerate(SR)
        fh.writeframes(pcm.tobytes())
    spec = {
        "words": [{"k": i, "start": s - 0.08, "end": e + 0.08} for i, (s, e) in enumerate(spans)],
        "gaps": [{"a": i, "b": i + 1} for i in range(4)],
        "groups": [{"g": 0, "words": [0, 1, 2, 3, 4], "nucleus": 2}],
    }
    features, _ = analyze(path, spec)
    rows = []
    for key in ("f0_peak_st", "f0_resid_st", "rms_db", "rms_peak_db", "active_dur"):
        values = [features["words"][str(i)][key] for i in range(5)]
        rows.append(
            {
                "case": f"prominence control: {key}",
                "snr_db": None,
                "top_word": int(np.argmax(values)),
                "expected_top_word": 2,
                "values": [round(v, 3) for v in values],
            }
        )
    silences = [round(g["silence_s"], 2) for g in features["gaps"]]
    rows.append({"case": "silence control (true 0.15 s gaps)", "snr_db": None, "measured_s": silences})
    return rows


def selftest(out: str) -> None:
    rng = np.random.default_rng(7)
    seconds = 1.2
    n = int(seconds * SR)
    t = np.arange(n) / SR
    amp = np.clip(np.minimum(t, seconds - t) / 0.05, 0, 1) * 0.3
    cases = {
        "steady 180 Hz": np.full(n, 180.0),
        "rise 150->250 Hz": 150.0 * (250.0 / 150.0) ** (t / seconds),
        "fall 250->150 Hz": 250.0 * (150.0 / 250.0) ** (t / seconds),
        "level 120 Hz (male)": np.full(n, 120.0),
        "steady 300 Hz": np.full(n, 300.0),
    }
    rows = []
    for name, freq in cases.items():
        for snr_db in (None, 20.0, 10.0):
            sig = harmonic(freq, amp)
            if snr_db is not None:
                power = np.mean(sig[amp > 0.2] ** 2)
                noise = rng.normal(0.0, np.sqrt(power / 10 ** (snr_db / 10)), n)
                sig = sig + noise
            tr = track(sig)
            f0 = tr["f0"]
            frame_t = frame_time(np.arange(len(f0)))
            truth = np.interp(frame_t, t, freq)
            inside = (frame_t > 0.1) & (frame_t < seconds - 0.1)
            voiced = tr["voiced"] & inside
            err_cents = 1200.0 * np.log2(f0[voiced] / truth[voiced])
            octave = np.abs(err_cents) > 600
            tail_ok = voiced & (frame_t > seconds - 0.4)
            tail_idx = np.nonzero(tail_ok)[0]
            slope_est = None
            slope_true = None
            if len(tail_idx) >= TAIL_MIN_FRAMES:
                ref = float(np.median(f0[voiced]))
                sst = to_st(f0[tail_idx], ref)
                slope_est = float(theil_sen(frame_t[tail_idx], sst) * TAIL_S)
                tst = 12.0 * np.log2(truth[tail_idx] / ref)
                slope_true = float(theil_sen(frame_t[tail_idx], tst) * TAIL_S)
            rows.append(
                {
                    "case": name,
                    "snr_db": snr_db,
                    "voiced_recall": float(voiced.sum() / max(inside.sum(), 1)),
                    "median_abs_err_cents": float(np.median(np.abs(err_cents))) if len(err_cents) else None,
                    "p95_abs_err_cents": float(np.percentile(np.abs(err_cents), 95)) if len(err_cents) else None,
                    "octave_error_rate": float(octave.mean()) if len(err_cents) else None,
                    "tail_slope_est_st": slope_est,
                    "tail_slope_true_st": slope_true,
                }
            )
    # noise only and silence must not be voiced
    noise_only = rng.normal(0.0, 0.05, n)
    tr = track(noise_only)
    rows.append({"case": "white noise only", "snr_db": None, "voiced_recall": float(tr["voiced"].mean())})
    rows.extend(prominence_control(out))
    with open(out, "w") as fh:
        json.dump(rows, fh, indent=2)
    for r in rows:
        print(
            f"{r['case']:<22} snr={str(r['snr_db']):<5} "
            + " ".join(f"{k}={v:.3f}" if isinstance(v, float) else f"{k}={v}" for k, v in r.items() if k not in ("case", "snr_db"))
        )


# ---------------------------------------------------------------- plot


def plot(audio: str, track_path: str, out: str, spec_path: str | None) -> None:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    x = decode(audio)
    with open(track_path) as fh:
        tr = json.load(fh)
    db = np.array(tr["db"])
    f0 = np.array(tr["f0"])
    times = frame_time(np.arange(len(db)))
    fig, axes = plt.subplots(3, 1, figsize=(14, 7), sharex=True)
    axes[0].plot(np.arange(len(x)) / SR, x, lw=0.4, color="#444")
    axes[0].set_ylabel("waveform")
    axes[1].plot(times, db, lw=0.8, color="#06c")
    axes[1].set_ylabel("RMS dB")
    axes[1].set_ylim(-100, 0)
    voiced = f0 > 0
    axes[2].plot(times[voiced], f0[voiced], ".", ms=2.5, color="#c30")
    axes[2].set_ylabel("F0 Hz")
    axes[2].set_ylim(60, 400)
    axes[2].set_xlabel("seconds")
    if spec_path:
        with open(spec_path) as fh:
            spec = json.load(fh)
        for w in spec["words"]:
            for ax in axes:
                ax.axvline(w["start"], color="#999", lw=0.3)
            axes[2].text(w["start"], 62, w.get("label", ""), rotation=90, fontsize=6, va="bottom")
    fig.tight_layout()
    fig.savefig(out, dpi=110)


def main() -> None:
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("analyze")
    a.add_argument("--audio", required=True)
    a.add_argument("--spec", required=True)
    a.add_argument("--out", required=True)
    a.add_argument("--track")
    s = sub.add_parser("selftest")
    s.add_argument("--out", required=True)
    p = sub.add_parser("plot")
    p.add_argument("--audio", required=True)
    p.add_argument("--track", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--spec")
    args = parser.parse_args()
    if args.cmd == "analyze":
        with open(args.spec) as fh:
            spec = json.load(fh)
        features, tracks = analyze(args.audio, spec)
        with open(args.out, "w") as fh:
            json.dump(features, fh)
        if args.track:
            with open(args.track, "w") as fh:
                json.dump(tracks, fh)
    elif args.cmd == "selftest":
        selftest(args.out)
    else:
        plot(args.audio, args.track, args.out, args.spec)


if __name__ == "__main__":
    main()
