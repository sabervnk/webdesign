export function pageSourceNote(internal) {
  const lines = [
    "Well, hello there, curious human!",
    ...(internal ? ["What are you looking for this deep in the site, anyway?"] : []),
    "Okay, enough snooping. It's just code and stuff back here.",
    "Go give the site's tools a spin and have fun.",
    "Off you go, sweetheart!",
  ];

  return `<!--\n  ${lines.join("\n  ")}\n-->`;
}
