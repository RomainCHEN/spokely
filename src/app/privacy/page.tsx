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
        title: "No account, no server-side script database",
        body: "Spokely has no sign-in and does not write scripts to a server-side database. Your last session (script, score, and layer settings) is kept in your browser's localStorage so you can come back to it. “Clear this session” removes it, and a private window avoids persistence.",
      },
      {
        title: "What leaves your browser",
        body: "When you press “Score this script”, the text is sent to our annotation API, which forwards it to DeepSeek to generate the prosody labels. When you press play on a line, that line is sent to Xiaomi MiMo to generate reference audio. Those providers process the text or audio under their own retention and training terms; we cannot promise that they do not retain or train on it. Do not paste confidential material.",
      },
      {
        title: "What we do store",
        body: "Per-instance, in-memory counters for abuse protection (IP, request count, word budget) and a small in-memory audio cache keyed by text. These are not written to a database and disappear when the server instance is recycled. Your browser may also cache reference audio for up to 24 hours (the response sets a private cache header).",
      },
      {
        title: "Third parties",
        body: "DeepSeek and Xiaomi MiMo process the text or audio under their own terms and privacy policies. If you are not comfortable with that, do not paste confidential material. The app is open source, so you can run it with your own keys.",
      },
      {
        title: "Who is responsible",
        body: "The controller for the hosted beta is Romain Chen, the maintainer of the Spokely open-source project. For a private privacy request, use GitHub’s private security advisory and mark it “privacy”; do not include script text. You can also self-host and remove this deployment from the path.",
      },
      {
        title: "Age and international processing",
        body: "The hosted studio is intended for users aged 16 and over. DeepSeek and Xiaomi MiMo may process data outside your country under their own policies. If you need a data processing agreement or a local-only deployment, self-host the open-source app.",
      },
      {
        title: "Lawful basis and retention",
        body: "We process the script or line you submit to provide the service you request. There is no server-side script database; in-memory counters and the audio cache last until the instance restarts, and browser audio may be cached for up to 24 hours. Provider copies are governed by the providers’ terms. Do not submit if you are not comfortable with that; self-host instead.",
      },
      {
        title: "Your rights",
        body: "Depending on where you live, you may have rights to access, correct, delete, or object to processing. We keep no server-side script database; the browser copy is under your control. Provider copies are governed by the providers’ terms; we will forward a request where we can, but cannot guarantee provider deletion. Use the private advisory and mark it “privacy”.",
      },
      {
        title: "Your controls",
        body: "Clear the local session from the studio; because we do not store scripts server-side, there is no server-side script record to delete. Use a private window if you do not want localStorage to persist. For security reports, use GitHub’s private security advisory. Do not post personal data or script excerpts in a public issue.",
      },
    ],
    contact: "Security reports · privacy questions",
    contactCta: "Private security advisory",
    back: "Back to the studio",
  },
  zh: {
    eyebrow: "隐私",
    title: "你的稿子，被认真对待。",
    updated: "最后更新 · 2026 年 11 月 29 日",
    sections: [
      {
        title: "没有账号，也没有服务器端稿件数据库",
        body: "Spokely 没有登录，也没有服务器端的稿件数据库。你的上一次会话（稿件、谱面、图层设置）保存在浏览器的 localStorage 里，方便回来继续。“清空这次会话”会删除它。",
      },
      {
        title: "什么会离开浏览器",
        body: "点“给这段稿子打谱”时，文本会发到我们的标注 API，再转给 DeepSeek 生成韵律标签。点某一行的播放时，那一行会发给小米 MiMo 生成示范音。这两家服务商按各自的保留与训练条款处理文本/音频；我们无法承诺它们不保留或不用于训练。请不要粘贴机密材料。",
      },
      {
        title: "我们会存什么",
        body: "为了防滥用，每个实例会在内存里保留计数（IP、请求次数、词数预算），以及一个按文本索引的小型音频缓存。这些不写入数据库，实例回收即消失。浏览器也可能缓存示范音最多 24 小时（响应设置了私有缓存头）。",
      },
      {
        title: "第三方",
        body: "DeepSeek 与小米 MiMo 按各自的条款和隐私政策处理文本或音频。如果你不方便，请不要粘贴机密材料。应用是开源的，你可以用自己的 key 自建。",
      },
      {
        title: "谁负责",
        body: "托管 beta 的控制者是 Spokely 开源项目的维护者 Romain Chen。私密隐私请求请走 GitHub 私有安全公告，并标注“privacy”；不要附稿件原文。你也可以自建部署，把这台服务器从路径中移除。",
      },
      {
        title: "年龄与跨境处理",
        body: "托管版工作台面向 16 岁及以上用户。DeepSeek 与小米 MiMo 可能按各自政策在你所在国家/地区之外处理数据。如果你需要数据处理协议或纯本地部署，可以自建这个开源应用。",
      },
      {
        title: "处理依据与保留",
        body: "我们处理你提交的稿件或单行，是为了提供你请求的服务。服务器端没有稿件数据库；内存计数与音频缓存保存到实例重启，浏览器音频最多缓存 24 小时。服务商副本受其条款约束。如果你不接受，请不要提交；可以自建部署。",
      },
      {
        title: "你的权利",
        body: "取决于你所在地区，你可能有权访问、更正、删除或反对处理。我们不在服务器端存稿件数据库；浏览器里的副本由你控制。服务商副本受其条款约束；我们会在力所能及时转发请求，但不能保证服务商删除。请走私有安全公告并标注“privacy”。",
      },
      {
        title: "你的控制",
        body: "在工作台清空本地会话；因为我们不在服务器端存稿件，所以没有服务器端稿件记录可删。如果不想让 localStorage 持久化，请使用无痕窗口。安全问题请走 GitHub 私有安全公告。不要在公开 issue 里贴个人信息或稿件片段。",
      },
    ],
    contact: "安全报告 · 隐私问题",
    contactCta: "私有安全公告",
    back: "返回工作台",
  },
};

export default function PrivacyPage() {
  const { t, lang } = useLang();
  const c = COPY[lang];
  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />
      <main className="container-page py-16 md:py-24">
        <Link href="/studio" className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted transition hover:text-ink">
          <ArrowLeft size={12} /> {c.back}
        </Link>
        <p className="eyebrow mt-8">{c.eyebrow}</p>
        <h1 className="display mt-4 max-w-3xl text-[clamp(2.8rem,5vw,4.8rem)]">{c.title}</h1>
        <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">{c.updated}</p>
        <div className="mt-12 max-w-3xl divide-y divide-rule border-y border-rule">
          {c.sections.map((section) => (
            <section key={section.title} className="py-6">
              <h2 className="font-serif text-2xl tracking-[-0.02em]">{section.title}</h2>
              <p className="mt-2 text-[14px] leading-[1.8] text-ink-soft">{section.body}</p>
            </section>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap items-center gap-4 text-[13px]">
          <span className="text-muted">{c.contact}</span>
          <a href="https://github.com/RomainCHEN/spokely/security/advisories/new" target="_blank" rel="noreferrer" className="font-medium text-accent-ink underline decoration-accent/30 underline-offset-4 hover:decoration-current">
            {c.contactCta}
          </a>
        </div>
        <div className="mt-8">
          <Link href="/studio" className="inline-flex h-11 items-center rounded-full bg-ink px-5 text-sm text-paper transition hover:bg-accent-ink">
            {t.header.openStudio}
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
