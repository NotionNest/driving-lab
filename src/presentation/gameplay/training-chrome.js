// Move the existing controls, never clone them: the game owns their values and listeners.
export function layoutTrainingChrome(host, active, sidePilot = false) {
  if (!active) return;
  const drive = host.querySelector("#drive");
  const sheet = host.querySelector("#driveManualSheet");
  const help = host.querySelector(".drive-help");
  const helpWasOpen = help.open;
  const placements = [
    ["#hint", "#driveHintSlot"],
    ["#sideTools", "#driveScenarioSlot"],
    ["#hillTools", "#driveScenarioSlot"],
    ["#examReviewReturn", "#driveFeedbackSlot"],
    ["#nextStation", "#examRibbon .quick"],
    ["#report", "#driveFeedbackSlot"],
    ["#failureReview", "#driveFeedbackSlot"],
    ["#sideReview", "#driveFeedbackSlot"],
    ["#sideDrill", "#driveFeedbackSlot"],
    ["#driveBriefing", "#driveManualBody"],
  ];
  if (sidePilot)
    placements.push(
      ["#sideTools", "#sidePauseOptions"],
      ["#modeBox", "#sidePauseOptions"],
      ["#viewBox", "#sidePauseOptions"],
      ["#view3d", "#sidePauseOptions"],
      ["#driveManualButton", "#sidePauseOptions"],
      ["#check", "#sidePauseRound"],
      ["#reset", "#sidePauseRound"],
      ["#driveHintSlot", ".drive-stage"],
      ["#manualHud", ".drive-stage"],
    );
  const restore = [];
  for (const [node, destination] of placements) {
    const item = host.querySelector(node);
    const anchor = document.createComment("training control");
    item.before(anchor);
    host.querySelector(destination).append(item);
    restore.push(() => anchor.replaceWith(item));
  }

  // The concise options stay in reach; their longer explanations belong in the manual.
  const explanations = ["#sideRules", "#hillTools .hintnote"].map((selector) => {
    const message = host.querySelector(selector);
    const original = message.parentElement;
    const anchor = document.createComment("training explanation");
    message.before(anchor);
    host.querySelector("#brief").after(message);
    const reflectVisibility = () => {
      message.hidden = original.hidden;
    };
    reflectVisibility();
    const observer = new MutationObserver(reflectVisibility);
    observer.observe(original, { attributes: true, attributeFilter: ["hidden"] });
    return () => {
      observer.disconnect();
      message.hidden = false;
      anchor.replaceWith(message);
    };
  });

  drive.dataset.immersive = "";
  help.open = false;
  if (sidePilot) {
    drive.dataset.sidePilot = "";
    host.querySelector("#sidePilotEdge").hidden = false;
  }
  return () => {
    if (sheet.matches(":popover-open")) sheet.hidePopover();
    delete drive.dataset.immersive;
    if (sidePilot) {
      host.querySelector("#sidePause").close();
      host.querySelector("#sidePilotEdge").hidden = true;
      delete drive.dataset.sidePilot;
    }
    help.open = helpWasOpen;
    explanations.reverse().forEach((undo) => undo());
    restore.reverse().forEach((undo) => undo());
  };
}
