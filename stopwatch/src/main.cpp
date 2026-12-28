// Cardputer ADV ストップウォッチ
// 操作: Space / Enter / G0 = スタート・ストップ
//       L = ラップ（計測中）、Del = リセット（停止中）
#include <M5Cardputer.h>

M5Canvas canvas;  // 親ディスプレイは pushSprite で明示的に指定する

bool running = false;
uint32_t startMs = 0;      // 計測再開時の millis()
uint32_t accumulated = 0;  // 停止までに貯まった時間
const int MAX_LAPS = 4;
uint32_t laps[MAX_LAPS];   // 新しい順
int lapCount = 0;          // 総ラップ数

// 操作音
void beep(float freq, uint32_t ms) {
  M5Cardputer.Speaker.tone(freq, ms);
}

uint32_t elapsed() {
  return running ? accumulated + (millis() - startMs) : accumulated;
}

String fmt(uint32_t ms) {
  char buf[16];
  uint32_t m = ms / 60000, s = (ms / 1000) % 60, cs = (ms / 10) % 100;
  snprintf(buf, sizeof(buf), "%02lu:%02lu.%02lu", m, s, cs);
  return String(buf);
}

void toggle() {
  if (running) {
    accumulated += millis() - startMs;
    running = false;
    beep(1000, 80);  // ストップ: 低めの音
    Serial.println("stop  " + fmt(accumulated));
  } else {
    startMs = millis();
    running = true;
    beep(2000, 80);  // スタート: 高めの音
    Serial.println("start");
  }
}

void lap() {
  if (!running) return;
  for (int i = MAX_LAPS - 1; i > 0; i--) laps[i] = laps[i - 1];
  laps[0] = elapsed();
  lapCount++;
  Serial.printf("lap %d %s\n", lapCount, fmt(laps[0]).c_str());
}

void reset() {
  if (running) return;
  accumulated = 0;
  lapCount = 0;
  beep(1500, 40);  // リセット: 短く2回
  delay(70);
  beep(1500, 40);
  Serial.println("reset");
}

void draw() {
  canvas.fillSprite(TFT_BLACK);

  // 状態表示
  canvas.setTextSize(1);
  canvas.setTextDatum(top_left);
  canvas.setTextColor(running ? TFT_GREEN : TFT_ORANGE);
  canvas.drawString(running ? "RUNNING" : (elapsed() ? "PAUSED" : "READY"), 4, 4);

  // メインの時間
  canvas.setTextDatum(top_center);
  canvas.setTextColor(TFT_WHITE);
  canvas.setFont(&fonts::Font7);  // 7セグ風
  canvas.setTextSize(0.9);
  canvas.drawString(fmt(elapsed()), canvas.width() / 2, 18);
  canvas.setFont(&fonts::Font0);

  // ラップ
  canvas.setTextSize(1);
  canvas.setTextDatum(top_left);
  int shown = lapCount < MAX_LAPS ? lapCount : MAX_LAPS;
  for (int i = 0; i < shown; i++) {
    canvas.setTextColor(i == 0 ? TFT_YELLOW : TFT_LIGHTGREY);
    canvas.drawString("Lap " + String(lapCount - i) + "  " + fmt(laps[i]), 4, 72 + i * 11);
  }

  // 操作ガイド
  canvas.setTextColor(TFT_DARKGREY);
  canvas.drawString("SPC:start/stop  L:lap  Del:reset", 4, canvas.height() - 10);

  canvas.pushSprite(&M5Cardputer.Display, 0, 0);
}

void setup() {
  auto cfg = M5.config();
  M5Cardputer.begin(cfg, true);
  Serial.begin(115200);
  M5Cardputer.Speaker.setVolume(128);
  M5Cardputer.Display.setRotation(0);  // ADVは0で横向き
  canvas.createSprite(M5Cardputer.Display.width(), M5Cardputer.Display.height());
  Serial.printf("Stopwatch ready rot=%d %dx%d\n", M5Cardputer.Display.getRotation(), M5Cardputer.Display.width(), M5Cardputer.Display.height());
}

void loop() {
  M5Cardputer.update();

  if (M5Cardputer.BtnA.wasPressed()) toggle();

  if (M5Cardputer.Keyboard.isChange() && M5Cardputer.Keyboard.isPressed()) {
    auto st = M5Cardputer.Keyboard.keysState();
    if (st.enter) toggle();
    if (st.del) reset();
    for (auto c : st.word) {
      if (c == ' ') toggle();
      else if (c == 'l' || c == 'L') lap();
    }
  }

  draw();
  delay(10);
}
