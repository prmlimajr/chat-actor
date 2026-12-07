const MODULE_ID = "chat-actor";

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "onlyRolls", {
    name: "CHAT-ACTOR.Settings.OnlyRolls.Name",
    hint: "CHAT-ACTOR.Settings.OnlyRolls.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
    onChange: () => ui.chat?.render?.(true)
  });

  game.settings.register(MODULE_ID, "source", {
    name: "CHAT-ACTOR.Settings.Source.Name",
    hint: "CHAT-ACTOR.Settings.Source.Hint",
    scope: "world",
    config: true,
    type: String,
    choices: {
      token: "CHAT-ACTOR.Settings.Source.Token",
      portrait: "CHAT-ACTOR.Settings.Source.Portrait"
    },
    default: "token",
    onChange: () => ui.chat?.render?.(true)
  });

  game.settings.register(MODULE_ID, "size", {
    name: "CHAT-ACTOR.Settings.Size.Name",
    hint: "CHAT-ACTOR.Settings.Size.Hint",
    scope: "client",
    config: true,
    type: Number,
    range: { min: 16, max: 64, step: 2 },
    default: 32,
    onChange: (value) => applySize(value)
  });
});

Hooks.once("ready", () => applySize(game.settings.get(MODULE_ID, "size")));

function applySize(value) {
  document.documentElement.style.setProperty("--chat-actor-size", `${Number(value) || 32}px`);
}

// v13+ entrega um HTMLElement; v12 entrega jQuery.
Hooks.once("init", () => {
  if ((game.release?.generation ?? 12) >= 13) {
    Hooks.on("renderChatMessageHTML", (message, html) => decorate(message, html));
  } else {
    Hooks.on("renderChatMessage", (message, html) => decorate(message, html[0] ?? html));
  }
});

function isRollMessage(message) {
  return message.isRoll || (message.rolls?.length ?? 0) > 0;
}

function resolveSpeaker(message) {
  const { scene, token, actor } = message.speaker ?? {};
  const tokenDoc = token ? game.scenes.get(scene)?.tokens.get(token) : null;
  const actorDoc = tokenDoc?.actor ?? (actor ? game.actors.get(actor) : null);
  return { tokenDoc, actorDoc };
}

function isUsableSrc(src) {
  return typeof src === "string" && src.length > 0 && !src.includes("*");
}

function resolveImage(tokenDoc, actorDoc) {
  const portrait = actorDoc?.img;
  if (game.settings.get(MODULE_ID, "source") === "portrait" && isUsableSrc(portrait)) return portrait;

  const candidates = [
    tokenDoc?.texture?.src,
    actorDoc?.prototypeToken?.texture?.src,
    portrait
  ];
  return candidates.find(isUsableSrc) ?? null;
}

function decorate(message, html) {
  if (!(html instanceof HTMLElement)) return;
  if (game.settings.get(MODULE_ID, "onlyRolls") && !isRollMessage(message)) return;

  const sender = html.querySelector(".message-header .message-sender");
  if (!sender || sender.querySelector(".chat-actor-img")) return;

  const { tokenDoc, actorDoc } = resolveSpeaker(message);
  if (!actorDoc && !tokenDoc) return;

  const src = resolveImage(tokenDoc, actorDoc);
  if (!src) return;

  const img = document.createElement("img");
  img.className = "chat-actor-img";
  img.src = src;
  img.alt = "";
  img.loading = "lazy";

  if (tokenDoc) {
    img.classList.add("chat-actor-clickable");
    img.dataset.tooltip = game.i18n.localize("CHAT-ACTOR.PanToToken");
    img.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      panToToken(tokenDoc);
    });
  }

  // Envolve o texto do nome para permitir reticências sem quebrar o layout.
  const name = document.createElement("span");
  name.className = "chat-actor-name";
  while (sender.firstChild) name.appendChild(sender.firstChild);

  sender.classList.add("chat-actor-sender");
  sender.append(img, name);
}

function panToToken(tokenDoc) {
  if (canvas?.scene?.id !== tokenDoc.parent?.id) return;
  const token = tokenDoc.object;
  if (!token?.visible) return;
  canvas.animatePan({ x: token.center.x, y: token.center.y });
  if (token.isOwner) token.control({ releaseOthers: true });
}
