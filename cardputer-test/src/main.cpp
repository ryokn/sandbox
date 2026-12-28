#include <M5Cardputer.h>

String line = "";

void drawHeader() {
  auto &d = M5Cardputer.Display;
  d.fillScreen(TFT_BLACK);
  d.setTextColor(TFT_GREEN, TFT_BLACK);
  d.setTextSize(2);
  d.setCursor(4, 4);
  d.println("Hello Cardputer!");
  d.setTextColor(TFT_WHITE, TFT_BLACK);
  d.setTextSize(1);
  d.setCursor(4, 28);
  d.println("Type keys. Enter=clear, Del=backspace");
  d.drawFastHLine(0, 40, d.width(), TFT_DARKGREY);
}

void drawLine() {
  auto &d = M5Cardputer.Display;
  d.fillRect(0, 44, d.width(), d.height() - 44, TFT_BLACK);
  d.setTextColor(TFT_YELLOW, TFT_BLACK);
  d.setTextSize(2);
  d.setCursor(4, 50);
  d.print("> " + line);
}

void setup() {
  auto cfg = M5.config();
  M5Cardputer.begin(cfg, true);
  Serial.begin(115200);
  M5Cardputer.Display.setRotation(1);
  drawHeader();
  drawLine();
  Serial.println("Cardputer test started");
}

void loop() {
  M5Cardputer.update();
  if (M5Cardputer.Keyboard.isChange() && M5Cardputer.Keyboard.isPressed()) {
    auto st = M5Cardputer.Keyboard.keysState();
    for (auto c : st.word) line += c;
    if (st.del && line.length()) line.remove(line.length() - 1);
    if (st.enter) line = "";
    drawLine();
    Serial.println("line: " + line);
  }
  if (M5Cardputer.BtnA.wasPressed()) {
    Serial.println("G0 pressed");
  }
}
