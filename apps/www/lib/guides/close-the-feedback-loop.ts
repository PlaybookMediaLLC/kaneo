import type { Guide } from "./types";

export const closeTheFeedbackLoop: Guide = {
  slug: "close-the-feedback-loop",
  question: "How do you close the feedback loop with customers?",
  title: "How to Close the Feedback Loop With Customers",
  description:
    "How to close the feedback loop: record who asked, reply at each decision, tell people when you ship or decline, and check that it actually happens.",
  summary:
    "The four moments to reply, how to keep track of who asked, message templates for each, and how to measure whether the loop gets closed.",
  answer:
    "Closing the loop means telling each customer what happened to their feedback. It takes three habits: recording who asked for what at the moment they ask, replying when you make a decision, and notifying those exact people when the change ships or when you decide not to build it. Most teams fail at the first habit, so when the feature finally lands, nobody knows who to tell.",
  sections: [
    {
      heading: "The four moments to reply",
      items: [
        {
          name: "Received",
          body: "Thank them, restate the problem in a sentence to show you understood, and say what happens next. Do not promise anything you have not decided.",
        },
        {
          name: "Decided",
          body: "When the request moves to planned or not planned, tell them. This is the reply most teams skip, and the one that shows the request was read.",
        },
        {
          name: "Shipped",
          body: "Tell them it is live, in a sentence or two, with a link to the changelog entry or help article showing how to use it.",
        },
        {
          name: "Follow-up",
          body: "For larger requests, ask a week or two later whether it solved their problem. The answers are the best input for the next version.",
        },
      ],
    },
    {
      heading: "Record who asked, when they ask",
      body: [
        "You cannot notify people you did not record. Every time feedback comes in, attach it to a request along with the customer, their account, and a quote of the problem in their own words. The quote matters: it keeps the request tied to a real need instead of a feature name.",
        "Feedback arrives everywhere: support conversations, sales calls, onboarding sessions, social posts. Give every team one place to log it, and make logging it faster than not logging it.",
        "When you merge duplicate requests, make sure everyone attached to each duplicate ends up on the surviving request. A merge that drops requesters breaks the loop silently.",
        "In Kaneo, Autopilot spots feedback in support conversations, requests on the feedback board link to tasks on project boards, and the changelog notifies subscribers and the customers who asked.",
      ],
    },
    {
      heading: "Message templates",
      items: [
        {
          name: "Received",
          body: "Thanks for this. If I understand right, you need to send reports to people outside your account without giving them a login. I have added it to our requests and attached your account, so you will hear from us when we decide.",
        },
        {
          name: "Planned",
          body: "Good news: sharing reports outside your account is now planned. We will let you know when it ships. If you have an example of a report you would share, reply with it. It helps us build the right thing.",
        },
        {
          name: "Not planned",
          body: "We have decided not to build public report links for now, because it would mean sharing data outside the access controls our customers rely on. In the meantime, scheduled CSV exports can cover most of the same need. Here is how to set one up.",
        },
        {
          name: "Shipped",
          body: "You asked for a way to share reports outside your account, and it is live today. Here is a two-minute guide. Thanks for asking. Requests like yours decide what we build.",
        },
      ],
    },
    {
      heading: "Automate the routine, write the important ones",
      body: [
        "Notifications to everyone who asked can be automatic, triggered when a request ships or changes status. That covers most cases and makes sure nobody is forgotten.",
        "Write personally to the customers who asked first, asked loudest, or would struggle without the change. A short note from the person who built it carries more weight than any template.",
      ],
    },
    {
      heading: "Saying no is part of the loop",
      body: [
        "A clear no closes the loop as well as a yes does. Give the reason in a sentence or two, offer a workaround if there is one, and leave the door open if the decision could change. Customers can plan around a no. They cannot plan around silence.",
      ],
    },
    {
      heading: "Mistakes to avoid",
      body: [
        "Promising dates to get a customer off the phone. The date becomes the thing they remember.",
        "Notifying weeks after launch. By then the customer has found a workaround or a competitor. Send the notice the day it ships.",
        "Generic blasts. A notice that does not mention what they asked for reads like marketing. Name the request in the first line.",
      ],
    },
    {
      heading: "How to measure it",
      body: [
        "Track the share of requests that have at least one customer attached. If it is low, the loop cannot close, whatever else you do.",
        "For each shipped request, check that a notification went out and how many days it took. Then count replies to those notices. Replies show customers noticed, and they often contain the next request.",
        "Finally, watch for customers asking for something you already shipped. Each one is a loop that did not close.",
      ],
    },
  ],
  faq: [
    {
      question: "What does closing the feedback loop mean?",
      answer:
        "Telling the customer what happened to their feedback: that you received it, what you decided, and when it shipped or why it did not. The loop is closed when the person who asked hears the outcome.",
    },
    {
      question: "Should we reply to every piece of feedback?",
      answer:
        "Acknowledge every one, even briefly. After that, reply at each decision and when it ships. Customers do not expect a yes to everything, but they do expect to hear back.",
    },
    {
      question: "How do we tell customers we will not build something?",
      answer:
        "Directly and with a reason. Mark the request not planned, explain why in one or two sentences, suggest a workaround if one exists, and notify everyone attached to it.",
    },
    {
      question: "What tools do we need to close the loop?",
      answer:
        "A place to log requests with the customers attached, a link from each request to the work, and a way to notify those customers. A spreadsheet and email can work for a small team. Kaneo puts feedback boards, project boards, and a changelog that notifies the customers who asked in one product.",
    },
  ],
  related: [
    { label: "Feedback boards", href: "/product/feedback" },
    {
      label: "How to run a customer feedback board",
      href: "/guides/customer-feedback-board",
    },
    {
      label: "A changelog that notifies customers",
      href: "/guides/changelog-that-notifies-customers",
    },
    { label: "Kaneo vs Canny", href: "/canny-alternative" },
    { label: "Kaneo vs Featurebase", href: "/featurebase-alternative" },
  ],
  updatedOn: "2026-12-01",
};
