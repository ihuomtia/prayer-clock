import { PRAYER_META, getLabel, toTimeString } from "../prayer/PrayerProvider.js";

const SVG_NS = "http://www.w3.org/2000/svg";

export class DialRenderer {
  constructor(root) {
    this.root = root;
    this.size = 1000;
    this.center = this.size / 2;
    this.radius = 438;
    this.handElements = {};
    this.overlayElements = {};
    this.markerElements = new Map();
    this.infoElements = {};
    this.centerElements = {};
  }

  mount(prayerDay, settings, location, engineOutput = null) {
    this.root.innerHTML = "";

    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${this.size} ${this.size}`);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Prayer clock dial");

    svg.appendChild(this.createBackdrop());
    this.tickGroup = document.createElementNS(SVG_NS, "g");
    svg.appendChild(this.tickGroup);

    const overlayGroup = document.createElementNS(SVG_NS, "g");
    this.overlayElements.duha = this.createArcPath("var(--overlay-duha)", 26, "duha");
    this.overlayElements.qiyam = this.createArcPath("var(--overlay-qiyam)", 30, "qiyam");
    overlayGroup.append(this.overlayElements.duha, this.overlayElements.qiyam);
    svg.appendChild(overlayGroup);

    this.markerGroup = document.createElementNS(SVG_NS, "g");
    svg.appendChild(this.markerGroup);

    const handsGroup = document.createElementNS(SVG_NS, "g");
    this.handElements.primary = this.createHand({
      length: this.radius * 0.7,
      backLength: this.radius * 0.06,
      width: 2,
      color: "var(--hand-primary)",
    });
    this.handElements.period = this.createHand({
      length: this.radius * 0.55,
      backLength: this.radius * 0.04,
      width: 1.5,
      color: "var(--hand-period)",
      dash: "4 3",
    });
    this.handElements.seconds = this.createHand({
      length: this.radius * 0.8,
      backLength: this.radius * 0.15,
      width: 1,
      color: "var(--hand-seconds)",
    });
    handsGroup.append(this.handElements.primary, this.handElements.period, this.handElements.seconds);
    svg.appendChild(handsGroup);

    const cap = document.createElementNS(SVG_NS, "circle");
    cap.setAttribute("cx", this.center);
    cap.setAttribute("cy", this.center);
    cap.setAttribute("r", String(this.radius * 0.015));
    cap.setAttribute("fill", "var(--hand-primary)");
    svg.appendChild(cap);

    svg.appendChild(this.createCenterOverlay());

    this.root.appendChild(svg);
    this.svg = svg;
    this.updatePrayerDay(prayerDay, settings, location, engineOutput);
  }

  updatePrayerDay(prayerDay, settings, location, engineOutput = null) {
    if (!this.svg) {
      this.mount(prayerDay, settings, location, engineOutput);
      return;
    }

    const prayerMarkers = getPrayerMarkers(prayerDay, engineOutput);
    this.tickGroup.innerHTML = "";
    this.tickGroup.appendChild(this.createTicks(prayerMarkers));

    this.markerGroup.innerHTML = "";
    this.markerElements.clear();

    prayerDay.prayers.forEach((prayer) => {
      const angle = prayerMarkers.find((marker) => marker.name === prayer.name)?.angle ?? 0;
      const marker = this.createMarker(prayer, angle, settings, location);
      this.markerElements.set(prayer.name, marker);
      this.markerGroup.appendChild(marker.group);
    });

    const markerAngles = Object.fromEntries(prayerMarkers.map((marker) => [marker.name, marker.angle]));
    this.overlayElements.duha.setAttribute("d", this.describeArc(markerAngles.sunrise ?? 60, markerAngles.duhr ?? 120, this.radius - 36));
    this.overlayElements.qiyam.setAttribute("d", this.describeArc(markerAngles.isha ?? 300, 360, this.radius - 36));
    this.overlayElements.duha.style.display = settings.overlays.duha ? "" : "none";
    this.overlayElements.qiyam.style.display = settings.overlays.qiyam ? "" : "none";
  }

  updateHands({ primaryAngle, periodAngle, secondsAngle }) {
    setRotation(this.handElements.primary, primaryAngle, this.center);
    setRotation(this.handElements.period, periodAngle, this.center);
    setRotation(this.handElements.seconds, secondsAngle, this.center);
  }

  updateInfo(periodText, countdownText) {
    this.infoElements.period.textContent = periodText;
    this.infoElements.countdown.textContent = countdownText;
  }

  updateCenterDisplay(digitalTime, settings) {
    this.centerElements.digital.textContent = digitalTime;
    this.centerElements.digital.style.display = settings.showDigitalClock ? "" : "none";
    this.infoElements.group.style.display = settings.showInfoOverlay ? "" : "none";
  }

  createBackdrop() {
    const group = document.createElementNS(SVG_NS, "g");

    const face = document.createElementNS(SVG_NS, "rect");
    face.setAttribute("x", "0");
    face.setAttribute("y", "0");
    face.setAttribute("width", String(this.size));
    face.setAttribute("height", String(this.size));
    face.setAttribute("fill", "var(--face)");
    group.appendChild(face);

    const ring = document.createElementNS(SVG_NS, "circle");
    ring.setAttribute("cx", this.center);
    ring.setAttribute("cy", this.center);
    ring.setAttribute("r", String(this.radius));
    ring.setAttribute("fill", "none");
    ring.setAttribute("stroke", "var(--ring)");
    ring.setAttribute("stroke-width", "2");
    group.appendChild(ring);

    return group;
  }

  createTicks(prayerMarkers) {
    const group = document.createElementNS(SVG_NS, "g");
    const segmentAngles = prayerMarkers.length > 0
      ? prayerMarkers.map((marker) => marker.angle)
      : [0, 60, 120, 180, 240, 300];

    segmentAngles.forEach((angle, index) => {
      group.appendChild(this.createTick(angle, true));
      const nextAngle = index === segmentAngles.length - 1 ? 360 : segmentAngles[index + 1];
      const span = nextAngle - angle;
      for (let step = 1; step < 5; step += 1) {
        group.appendChild(this.createTick(angle + (span * step) / 5, false));
      }
    });

    return group;
  }

  createTick(angle, isMajor) {
    const tick = document.createElementNS(SVG_NS, "line");
    const innerRadius = this.radius - (isMajor ? 32 : 20);
    const outerRadius = this.radius - 2;
    const [x1, y1] = polarToCartesian(this.center, this.center, innerRadius, angle);
    const [x2, y2] = polarToCartesian(this.center, this.center, outerRadius, angle);
    tick.setAttribute("x1", x1);
    tick.setAttribute("y1", y1);
    tick.setAttribute("x2", x2);
    tick.setAttribute("y2", y2);
    tick.setAttribute("stroke", isMajor ? "var(--tick-major)" : "var(--tick-minor)");
    tick.setAttribute("stroke-width", isMajor ? "2" : "1");
    return tick;
  }

  createMarker(prayer, angle, settings, location) {
    const group = document.createElementNS(SVG_NS, "g");
    const isSunrise = prayer.name === "sunrise";
    const tone = isSunrise ? "var(--marker-dim)" : "var(--marker)";
    const textRotation = getReadableRadialRotation(angle);
    const [tickInnerX, tickInnerY] = polarToCartesian(this.center, this.center, this.radius - 38, angle);
    const [tickOuterX, tickOuterY] = polarToCartesian(this.center, this.center, this.radius - 4, angle);
    const tick = document.createElementNS(SVG_NS, "line");
    tick.setAttribute("x1", tickInnerX);
    tick.setAttribute("y1", tickInnerY);
    tick.setAttribute("x2", tickOuterX);
    tick.setAttribute("y2", tickOuterY);
    tick.setAttribute("stroke", "var(--tick-major)");
    tick.setAttribute("stroke-width", "2");
    group.appendChild(tick);

    const [labelX, labelY] = polarToCartesian(this.center, this.center, this.radius - 86, angle);
    const labelBlock = document.createElementNS(SVG_NS, "text");
    labelBlock.setAttribute("x", labelX);
    labelBlock.setAttribute("y", labelY);
    labelBlock.setAttribute("text-anchor", "middle");
    labelBlock.setAttribute("dominant-baseline", "middle");
    labelBlock.setAttribute("fill", tone);
    labelBlock.setAttribute("transform", `rotate(${textRotation} ${labelX} ${labelY})`);

    const meta = PRAYER_META.find((entry) => entry.name === prayer.name);
    const lines = getMarkerLines(meta, settings.labelLang);
    const lineHeight = 22;
    const startOffset = lines.length > 1 ? -lineHeight / 2 : 0;

    lines.forEach((line, lineIndex) => {
      const span = document.createElementNS(SVG_NS, "tspan");
      span.setAttribute("x", labelX);
      span.setAttribute("dy", lineIndex === 0 ? String(startOffset) : String(lineHeight));
      span.setAttribute("font-size", line.script === "ar" ? "26" : "17");
      span.setAttribute("font-weight", line.script === "ar" ? "700" : "500");
      span.textContent = line.text;
      labelBlock.appendChild(span);
    });
    group.appendChild(labelBlock);

    const [timeX, timeY] = polarToCartesian(this.center, this.center, this.radius * 0.72, angle);
    const timeLabel = document.createElementNS(SVG_NS, "text");
    timeLabel.setAttribute("x", timeX);
    timeLabel.setAttribute("y", timeY);
    timeLabel.setAttribute("fill", "var(--time-label)");
    timeLabel.setAttribute("font-size", "14");
    timeLabel.setAttribute("font-weight", "500");
    timeLabel.setAttribute("text-anchor", "middle");
    timeLabel.setAttribute("dominant-baseline", "middle");
    timeLabel.setAttribute("transform", `rotate(${textRotation} ${timeX} ${timeY})`);
    timeLabel.textContent = toTimeString(prayer.time, location.timezone);
    timeLabel.style.display = settings.showPrayerTimes ? "" : "none";
    group.appendChild(timeLabel);

    return { group, labelBlock, timeLabel };
  }

  createHand({ length, backLength, width, color, dash = "" }) {
    const hand = document.createElementNS(SVG_NS, "line");
    hand.setAttribute("x1", this.center);
    hand.setAttribute("y1", this.center + backLength);
    hand.setAttribute("x2", this.center);
    hand.setAttribute("y2", this.center - length);
    hand.setAttribute("stroke", color);
    hand.setAttribute("stroke-linecap", "round");
    hand.setAttribute("stroke-width", String(width));
    if (dash) {
      hand.setAttribute("stroke-dasharray", dash);
    }
    return hand;
  }

  createArcPath(color, width, name) {
    const path = document.createElementNS(SVG_NS, "path");
    path.dataset.overlay = name;
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", color);
    path.setAttribute("stroke-width", String(width));
    path.setAttribute("stroke-linecap", "round");
    return path;
  }

  createCenterOverlay() {
    const group = document.createElementNS(SVG_NS, "g");

    const digital = document.createElementNS(SVG_NS, "text");
    digital.setAttribute("x", this.center);
    digital.setAttribute("y", String(this.center + 70));
    digital.setAttribute("fill", "var(--marker)");
    digital.setAttribute("font-size", "30");
    digital.setAttribute("font-weight", "600");
    digital.setAttribute("text-anchor", "middle");
    digital.setAttribute("dominant-baseline", "middle");
    group.appendChild(digital);

    const infoGroup = document.createElementNS(SVG_NS, "g");
    infoGroup.classList.add("info-overlay");

    const period = document.createElementNS(SVG_NS, "text");
    period.setAttribute("x", this.center);
    period.setAttribute("y", String(this.center + 118));
    period.setAttribute("fill", "var(--time-label)");
    period.setAttribute("font-size", "18");
    period.setAttribute("font-weight", "500");
    period.setAttribute("text-anchor", "middle");

    const countdown = document.createElementNS(SVG_NS, "text");
    countdown.setAttribute("x", this.center);
    countdown.setAttribute("y", String(this.center + 148));
    countdown.setAttribute("fill", "var(--marker)");
    countdown.setAttribute("font-size", "24");
    countdown.setAttribute("font-weight", "600");
    countdown.setAttribute("text-anchor", "middle");

    infoGroup.append(period, countdown);
    group.appendChild(infoGroup);
    this.centerElements = { digital };
    this.infoElements = { group: infoGroup, period, countdown };
    return group;
  }

  describeArc(startAngle, endAngle, radius) {
    const start = polarToCartesian(this.center, this.center, radius, endAngle);
    const end = polarToCartesian(this.center, this.center, radius, startAngle);
    const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
    return `M ${start[0]} ${start[1]} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end[0]} ${end[1]}`;
  }
}

function getPrayerMarkers(prayerDay, engineOutput) {
  if (engineOutput?.prayerMarkers?.length) {
    return engineOutput.prayerMarkers;
  }

  return prayerDay.prayers.map((prayer, index) => ({
    name: prayer.name,
    angle: index * 60,
  }));
}

function getMarkerLines(meta, labelLang) {
  if (!meta) {
    return [];
  }

  if (labelLang === "en") {
    return [{ text: getLabel(meta, "en"), script: "en" }];
  }

  if (labelLang === "both") {
    return [
      { text: getLabel(meta, "ar"), script: "ar" },
      { text: getLabel(meta, "en"), script: "en" },
    ];
  }

  return [{ text: getLabel(meta, "ar"), script: "ar" }];
}

function polarToCartesian(cx, cy, radius, angleInDegrees) {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180;
  return [cx + radius * Math.cos(angleInRadians), cy + radius * Math.sin(angleInRadians)];
}

function getReadableRadialRotation(angle) {
  let rotation = angle - 90;

  if (rotation > 90) {
    rotation -= 180;
  }

  if (rotation < -90) {
    rotation += 180;
  }

  return rotation;
}

function setRotation(node, angle, center) {
  node.setAttribute("transform", `rotate(${angle} ${center} ${center})`);
}
