export interface Sample {
  id: string;
  label: string;
  labelZh: string;
  hint: string;
  hintZh: string;
  script: string;
}

export const SAMPLES: Sample[] = [
  {
    id: "launch",
    label: "Product launch",
    labelZh: "产品发布",
    hint: "A founder introduces a tool",
    hintZh: "一段产品开场白",
    script: `Hi, I'm Maya, and I'm a senior finance major at NYU. Most of us can write the words. The hard part is the delivery.

We're not here to erase your accent; we're here to show you one way to shape the line. A script can carry the words and the delivery at the same time.`,
  },
  {
    id: "talk",
    label: "Conference talk",
    labelZh: "会议演讲",
    hint: "A research finding, told simply",
    hintZh: "把一个研究结论讲清楚",
    script: `I want to start with a question. Why do some non-native speakers sound completely convincing in a meeting, while others, with better grammar, get interrupted?

A team I worked with spent three years listening. They recorded four hundred presentations, and we asked listeners one question: how much effort did that take? Prosody was part of the answer — not the whole answer.

It had to do with rhythm, with where the speaker paused, with which word they chose to land. In other words, the delivery was one thing that did the convincing.

So today, I'm going to show you how that delivery works, and how we can teach it in about ten minutes.`,
  },
  {
    id: "interview",
    label: "Interview intro",
    labelZh: "面试自我介绍",
    hint: "A confident self-introduction",
    hintZh: "一段有底气的自我介绍",
    script: `Thanks for making the time. I'm Wei, and I lead product operations at a logistics startup in Shenzhen.

The short version of my story is this: I started in finance, moved into operations, and discovered that I love the messy part, the part where the data stops agreeing with the spreadsheet.

Last year, our team cut delivery time by thirty percent. Not by working harder, but by listening to the drivers. They told us where the real bottlenecks were, and we rebuilt the route plan around them.

I'm here because I want to do that kind of work at a larger scale.`,
  },
];
