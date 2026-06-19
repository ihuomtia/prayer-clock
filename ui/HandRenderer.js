export class HandRenderer {
  constructor(dialRenderer) {
    this.dialRenderer = dialRenderer;
  }

  update(engineOutput) {
    this.dialRenderer.updateHands(engineOutput);
  }
}
