// The press kit's own copy. It used to come from the shared i18n catalogue, whose press text
// describes the upstream project management app, so apps/www keeps its own.
export const press = {
  title: "Press kit",
  headline: "Kaneo press kit",
  intro:
    "Kaneo logos and product screenshots for articles, videos and other media.",
  description:
    "Kaneo press resources: what it is, logos, product screenshots and how to reach us.",
  downloadKit: "Download all assets",
  boilerplateTitle: "About Kaneo",
  boilerplate:
    "Kaneo is customer support with the feedback loop built in, built by Yoan. Teams answer customers from one inbox with an AI assistant and a help center, collect requests on feedback boards, and publish a roadmap and a changelog that tell people when what they asked for has shipped. Kaneo is available as a cloud service, or as a dedicated Enterprise instance.",
  logosTitle: "Logos",
  darkLogo: "Dark wordmark",
  darkLogoAlt: "Dark Kaneo logo on a light background",
  darkLogoDetail: "SVG",
  lightLogo: "Light wordmark",
  lightLogoAlt: "Light Kaneo logo on a dark background",
  lightLogoDetail: "SVG",
  icon: "App icon",
  iconAlt: "Kaneo app icon",
  iconDetail: "PNG, 512 × 512",
  download: "Download",
  screenshotsTitle: "Screenshots",
  contactTitle: "Press enquiries",
  contactBody:
    "Contact the Kaneo team for product questions, interviews or more material.",
  usageContrast:
    "Choose the light wordmark for dark backgrounds and the dark wordmark for light backgrounds.",
  usageProportions:
    "Keep the original proportions and colors, without stretching or adding effects.",
  usageSpace:
    "Leave enough space around the logo to keep it clear and readable.",
};

// Real support screens with fictional data (scripts/ui-review-bot/quills-screenshots.mjs).
export const pressScreens = [
  {
    file: "inbox",
    title: "Inbox",
    alt: "Support inbox with a customer conversation open",
  },
  {
    file: "assistant",
    title: "Autopilot",
    alt: "Feature requests the assistant found in support conversations",
  },
  {
    file: "help-center",
    title: "Help center",
    alt: "Public help center with searchable article collections",
  },
  {
    file: "feedback",
    title: "Roadmap",
    alt: "Feedback roadmap with requests in open, under review and planned",
  },
  {
    file: "changelog",
    title: "Changelog",
    alt: "Public changelog with published product updates",
  },
  {
    file: "status",
    title: "Status page",
    alt: "Public status page with every component operational",
  },
];

export const pressLinks = {
  website: "https://kaneo.app",
  docs: "https://kaneo.app/docs/core",
  cloud: "https://cloud.kaneo.app",
  email: "support@kaneo.app",
};
