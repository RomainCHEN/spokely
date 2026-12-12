"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { useLang } from "@/lib/i18n";

const COPY = {
  en: {
    eyebrow: "Privacy",
    title: "Your script, handled with care.",
    updated: "Last updated · 29 November 2026",
    sections: [
      {
        title: "At a glance",
        body: "No account, no server-side script database. Your last session lives in this browser’s localStorage and never leaves it unless you score or play a line. “Clear this session” removes it; a private window avoids persistence.",
      },
      {
        title: "What you can do",
        body: "Clear the local session from the studio. Because there is no server-side script record, there is nothing server-side to delete. Provider copies are separate and governed by their terms; where we can, we will forward a deletion request, but we cannot guarantee provider deletion. For a private request, use the advisory link below and mark it “privacy”; do not include script text.",
      },
      {
        title: "What leaves your browser",
        body: "Scoring sends the text to our annotation API, which forwards it to DeepSeek. Playing a line sends that line to Xiaomi MiMo for reference audio. The providers process text or audio under their own retention and training terms. Do not paste confidential material.",
      },
      {
        title: "Microphone and recordings",
        body: "RSI shadowing practice asks for the microphone only when you press start, and only while the practice panel is open. Your recording is decoded and compared inside this browser; it is never uploaded, saved, or sent to a provider. Closing the panel releases the microphone. You can deny access and still use every other part of the studio.",
      },
      {
        title: "What we keep",
        body: "Per server instance, in memory: hourly and daily request/word counters, a daily word budget, and a 24 MB LRU audio cache. Counters reset on their hour/day boundary; the cache is evicted by size or when the instance restarts. Nothing is written to a database. Your browser may cache reference audio for up to 24 hours.",
      },
      {
        title: "Your rights",
        body: "Depending on where you live, you may have rights to access, correct, delete, or object to processing. The controller for the hosted beta is Romain Chen, maintainer of the Spokely open-source project. We process what you submit to provide the service you request; do not submit if you do not accept the provider terms. The hosted studio is for users aged 16 and over; providers may process data outside your country under their own policies.",
      },
      {
        title: "Contact",
        body: "Privacy requests and security reports both use GitHub’s private advisory. Mark privacy requests “privacy” and do not attach script text. If you need a data processing agreement or a local-only deployment, self-host the open-source app.",
      },
    ],
    contact: "Privacy requests · security reports",
    contactCta: "Open private advisory (mark privacy)",
    back: "Back to the studio",
  },
  zh: {
    eyebrow: "隐私",
    title: "稿子怎么处理",
    updated: "最后更新 · 2026 年 11 月 29 日",
    sections: [
      {
        title: "先说重点",
        body: "不用注册，服务器端也没有稿件数据库。上一次会话只留在浏览器 localStorage；不标注、也不播放示范音，就不会离开浏览器。点“清空这次会话”即可删除，用无痕窗口则不会留下记录。",
      },
      {
        title: "你可以做什么",
        body: "在工作台点“清空这次会话”。服务器端没有稿件记录，所以没有服务器端稿件可删。服务商手里的副本是另一回事，受他们的条款约束；我们会在力所能及时转发删除请求，但不能保证服务商一定删除。隐私请求请用下方公告并标注“privacy”，不要附稿件原文。",
      },
      {
        title: "什么会离开浏览器",
        body: "开始标注时，稿子会发到我们的标注 API，再转给 DeepSeek。点某行播放时，这一行会发给小米 MiMo 生成示范音。两家服务商按各自的保留与训练条款处理文本、音频。请不要贴机密材料。",
      },
      {
        title: "麦克风与录音",
        body: "跟读练习只在你按下“开始跟读”时请求麦克风，并且只在练习面板打开期间使用。录音只在浏览器内解码、比较，不会上传、不会保存，也不会发给任何服务商。关闭面板即释放麦克风；拒绝授权也仍然可以使用工作台的其他功能。",
      },
      {
        title: "我们会保留什么",
        body: "每个服务器实例的内存里：按小时/按天的请求与词数计数、每日词数预算，以及一个 24 MB 的 LRU 音频缓存。计数到点重置，缓存按容量淘汰或随实例重启消失；不写入数据库。浏览器可能缓存示范音最多 24 小时。",
      },
      {
        title: "你的权利",
        body: "不同地区可能赋予你查阅、更正、删除，或反对我们处理这些数据的权利。托管公测版的负责人是 Spokely 开源项目维护者 Romain Chen。我们处理你提交的内容，是为了提供你请求的服务；如果不接受服务商条款，请不要提交。托管版面向 16 岁及以上用户；服务商也可能按各自政策，把数据传到你所在国家/地区之外处理。",
      },
      {
        title: "联系",
        body: "隐私请求和安全报告都走 GitHub 私有安全公告。隐私请求请标注“privacy”，不要附稿件原文。如果你需要数据处理协议或纯本地部署，可以自建这个开源应用。",
      },
    ],
    contact: "隐私请求 · 安全报告",
    contactCta: "打开私有公告（标注 privacy）",
    back: "返回工作台",
  },
};

export function PrivacyClient() {
  const { t, lang } = useLang();
  const c = COPY[lang];
  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="container-page py-16 md:py-24">
        <Link href="/studio" className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted transition hover:text-ink">
          <ArrowLeft size={12} /> {c.back}
        </Link>
        <h1 className="display mt-8 max-w-2xl text-[clamp(2.8rem,5vw,4.8rem)]">{c.title}</h1>
        <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">{c.updated}</p>
        <div className="mt-12 max-w-prose divide-y divide-rule border-y border-rule">
          {c.sections.map((section) => (
            <section key={section.title} className="py-6">
              <h2 className="font-serif text-2xl tracking-[-0.02em]">{section.title}</h2>
              <p className="mt-2 text-[15px] leading-[1.8] text-ink-soft">{section.body}</p>
            </section>
          ))}
        </div>
        <p className="mt-6 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
          {lang === "zh" ? "服务商隐私政策：" : "Provider privacy policies:"}{" "}
          <a href="https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html" target="_blank" rel="noreferrer" className="underline decoration-rule underline-offset-2 hover:text-ink">
            DeepSeek
          </a>
          <a href="https://privacy.mi.com/XiaomiMiMoPlatform/os/en_GB/" target="_blank" rel="noreferrer" className="underline decoration-rule underline-offset-2 hover:text-ink">
            Xiaomi MiMo
          </a>
        </p>
        <div className="mt-10 flex flex-wrap items-center gap-4 text-[13px]">
          <span className="text-muted">{c.contact}</span>
          <a href="https://github.com/RomainCHEN/spokely/security/advisories/new" target="_blank" rel="noreferrer" className="font-medium text-accent-ink underline decoration-accent/30 underline-offset-4 hover:decoration-current">
            {c.contactCta}
          </a>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
