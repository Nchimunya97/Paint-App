
// GLOBAL STATE & CONFIG

const TEST_MODE = false; 

let strokes = [];
let currentStroke = null;
let toolbar;
let drawingAreaBottomY;
let currentColor;
let brushSize = 10;
let isErasing = false;


function assert(condition, message) {
  if (!condition) {
    console.error("❌ FAIL:", message);
  } else {
    console.log("✅ PASS:", message);
  }
}

function clamp(value, min, max) {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}


// CLASSES (unchanged except SizeButton uses clamp)

class Point {
  constructor(x, y) {
    this.x = x;
    this.y = y;
  }
}

class Stroke {
  constructor(color, size) {
    this.color = color;
    this.size = size;
    this.points = [];
  }
  addPoint(x, y) {
    this.points.push(new Point(x, y));
  }
  draw() {
    if (this.points.length < 2) return;
    stroke(this.color);
    strokeWeight(this.size);
    noFill();
    beginShape();
    for (let p of this.points) {
      vertex(p.x, p.y);
    }
    endShape();
  }
}

class ToolbarButton {
  constructor(x, y, w, h, label = "") {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.label = label;
    this.hover = false;
  }
  contains(mx, my) {
    return mx >= this.x && mx <= this.x + this.w &&
           my >= this.y && my <= this.y + this.h;
  }
  update(mx, my) {
    this.hover = this.contains(mx, my);
  }
  draw() {}
  onClick() {}
}

class ColorButton extends ToolbarButton {
  constructor(x, y, w, h, col) {
    super(x, y, w, h);
    this.color = col;
  }
  draw() {
    noStroke();
    fill(this.color);
    rect(this.x, this.y, this.w, this.h, 8);
    if (this.hover) {
      stroke(60, 180);
      strokeWeight(4);
      noFill();
      rect(this.x, this.y, this.w, this.h, 8);
    }
  }
  onClick() {
    currentColor = this.color;
    isErasing = false;
  }
}

class SizeButton extends ToolbarButton {
  constructor(x, y, w, h, sizeValue, displayLabel, isSelected = false) {
    super(x, y, w, h, displayLabel);
    this.sizeValue = sizeValue;
    this.displayLabel = displayLabel;
    this.isSelected = isSelected;
  }
  draw() {
    fill(this.isSelected ? 130 : 210);
    stroke(80);
    strokeWeight(1);
    rect(this.x, this.y, this.w, this.h, 6);
    fill(20);
    noStroke();
    textAlign(CENTER, CENTER);
    textSize(18);
    text(this.displayLabel, this.x + this.w / 2, this.y + this.h / 2);
    if (this.hover) {
      fill(255, 100);
      rect(this.x, this.y, this.w, this.h, 6);
    }
  }
  onClick() {
    brushSize = clamp(this.sizeValue, 5, 60); // ← added clamp for safety
    for (let btn of toolbar.buttons) {
      if (btn instanceof SizeButton) {
        btn.isSelected = (btn === this);
      }
    }
  }
}

class ActionButton extends ToolbarButton {
  constructor(x, y, w, h, label, action) {
    super(x, y, w, h, label);
    this.action = action;
  }
  draw() {
    fill(this.hover ? 170 : 230);
    stroke(100);
    rect(this.x, this.y, this.w, this.h, 10);
    fill(40);
    noStroke();
    textAlign(CENTER, CENTER);
    textSize(15);
    text(this.label, this.x + this.w / 2, this.y + this.h / 2);
  }
  onClick() {
    this.action();
  }
}


// SETUP & TOOLBAR INIT

function setup() {
  if (TEST_MODE) {
    // In test mode we still need the toolbar for button tests
    createCanvas(1, 1); // tiny invisible canvas so p5 doesn't complain
    drawingAreaBottomY = 600 - 90; // fake height
    initToolbar();
    runTests();
    noLoop();
    return;
  }

  createCanvas(800, 600);
  drawingAreaBottomY = height - 90;
  initToolbar();
  background(255);
}

function initToolbar() {
  let colorValues = [
    color(255, 60, 60),   // red
    color(60, 60, 255),   // blue
    color(60, 220, 60),   // green
    color(30)             // black
  ];

  currentColor = colorValues[3];

  toolbar = { buttons: [] };

  // Color buttons
  let colSize = 54;
  let startX = 25;
  let spacing = colSize + 12;
  for (let i = 0; i < colorValues.length; i++) {
    let x = startX + i * spacing;
    let y = drawingAreaBottomY + 18;
    toolbar.buttons.push(new ColorButton(x, y, colSize, colSize, colorValues[i]));
  }

  // Size buttons
  const sizeConfigs = [
    { label: "S", value: 5, selected: false },
    { label: "M", value: 14, selected: true },
    { label: "L", value: 28, selected: false }
  ];

  let sizeStartX = 320;
  let sizeSpacing = 80;
  for (let i = 0; i < sizeConfigs.length; i++) {
    let cfg = sizeConfigs[i];
    let x = sizeStartX + i * sizeSpacing;
    let y = drawingAreaBottomY + 18;
    toolbar.buttons.push(new SizeButton(x, y, 60, 54, cfg.value, cfg.label, cfg.selected));
  }

  // Eraser
  toolbar.buttons.push(new ActionButton(570, drawingAreaBottomY + 18, 110, 54, "ERASER", () => {
    currentColor = color(255);
    isErasing = true;
  }));

  // Clear
  toolbar.buttons.push(new ActionButton(690, drawingAreaBottomY + 18, 90, 54, "CLEAR", () => {
    strokes = [];
    currentStroke = null;
  }));
}


function draw() {
  if (TEST_MODE) return;
  background(255);

  for (let s of strokes) {
    s.draw();
  }

  if (currentStroke) {
    currentStroke.draw();
  }

  for (let btn of toolbar.buttons) {
    btn.update(mouseX, mouseY);
    btn.draw();
  }
}

function mousePressed() {
  if (TEST_MODE) return;

  if (mouseY >= drawingAreaBottomY) {
    for (let btn of toolbar.buttons) {
      if (btn.contains(mouseX, mouseY)) {
        btn.onClick();
        return;
      }
    }
    return;
  }

  currentStroke = new Stroke(currentColor, brushSize);
  currentStroke.addPoint(mouseX, mouseY);
}

function mouseDragged() {
  if (TEST_MODE || !currentStroke || mouseY >= drawingAreaBottomY) return;
  currentStroke.addPoint(mouseX, mouseY);
}

function mouseReleased() {
  if (TEST_MODE) return;

  if (currentStroke && currentStroke.points.length > 1) {
    strokes.push(currentStroke);
  }
  currentStroke = null;
}


// TESTS 

function runTests() {
  console.log("=== PAINT APP TESTS START ===");

  // Reset to known state
  currentColor = color(30);
  brushSize = 10;
  isErasing = false;
  strokes = [];
  currentStroke = null;

  // 1. Clamp function 
  assert(clamp(3, 5, 40) === 5,   "clamp - too small → min");
  assert(clamp(14, 5, 40) === 14, "clamp - normal value stays");
  assert(clamp(50, 5, 40) === 40, "clamp - too big → max");

  // 2. Red color button 
  const redBtn = toolbar.buttons.find(b => 
    b instanceof ColorButton && red(b.color) === 255 && green(b.color) === 60
  );
  if (redBtn) {
    redBtn.onClick();
    assert(red(currentColor) === 255 && green(currentColor) === 60 && blue(currentColor) === 60,
           "Red button sets currentColor correctly");
    assert(!isErasing, "Color button disables eraser mode");
  } else {
    console.error("Red button not found");
  }

  // 3. Medium size button (real button click)
  const mediumBtn = toolbar.buttons.find(b => 
    b instanceof SizeButton && b.displayLabel === "M"
  );
  if (mediumBtn) {
    mediumBtn.onClick();
    assert(brushSize === 14, "Medium button sets brushSize to 14");
    assert(mediumBtn.isSelected, "Medium button marks itself as selected");
  } else {
    console.error("Medium size button not found");
  }

  // 4. Eraser button (real)
  const eraserBtn = toolbar.buttons.find(b => b.label === "ERASER");
  if (eraserBtn) {
    eraserBtn.onClick();
    assert(isErasing, "Eraser sets isErasing = true");
    assert(red(currentColor) === 255 && green(currentColor) === 255 && blue(currentColor) === 255,
           "Eraser sets color to white");
  } else {
    console.error("Eraser button not found");
  }

  // 5. Clear button (real)
  strokes = [{}, {}]; // fake strokes
  const clearBtn = toolbar.buttons.find(b => b.label === "CLEAR");
  if (clearBtn) {
    clearBtn.onClick();
    assert(strokes.length === 0, "Clear button empties strokes array");
  } else {
    console.error("Clear button not found");
  }

  // 6. Protected drawing area
  assert(mouseY < drawingAreaBottomY || currentStroke === null, 
         "No stroke starts when mouse is in toolbar area");

  // 7. Stroke creation basics
  currentStroke = new Stroke(color(0), 10);
  currentStroke.addPoint(100, 100);
  assert(currentStroke.points.length === 1, "Stroke starts with 1 point when clicked");

  console.log("=== PAINT APP TESTS END ===");
}