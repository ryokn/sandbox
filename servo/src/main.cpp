// Cardputer ADV サーボ(SG90)操作プロトタイプ
// 配線: EXTヘッダー 4番(GND)→茶, 6番(5VOUT)→赤, 5番(G6)→橙(信号)
// 操作: , / = -5° / +5°   ; . = +1° / -1°
//       1 / 2 / 3 = 0° / 90° / 180°
//       Space = スイープ(往復)の開始・停止
#include <M5Cardputer.h>

const int SERVO_PIN = 6;       // EXTヘッダー 5番ピン (G6)
const int SERVO_FREQ = 50;     // 50Hz = 20ms周期
const int SERVO_RES = 14;      // 14bit (0〜16383)
const int PULSE_MIN_US = 500;  // 0° のパルス幅 (SG90の目安)
const int PULSE_MAX_US = 2400; // 180° のパルス幅
const bool SERVO_REVERSE = true; // 画面のメーターと実物の回転方向を合わせる

M5Canvas canvas;
int angle = 90;
bool sweeping = false;
int sweepDir = 1;
uint32_t lastSweep = 0;

void writeServo(int deg) {
  deg = constrain(deg, 0, 180);
  angle = deg;
  int outDeg = SERVO_REVERSE ? 180 - deg : deg;
  uint32_t us = map(outDeg, 0, 180, PULSE_MIN_US, PULSE_MAX_US);
  uint32_t duty = (uint32_t)((uint64_t)us * ((1 << SERVO_RES) - 1) / 20000);
  ledcWrite(SERVO_PIN, duty);
}

void draw() {
  canvas.fillSprite(TFT_BLACK);
  int w = canvas.width();

  canvas.setTextDatum(top_left);
  canvas.setTextSize(1);
  canvas.setTextColor(sweeping ? TFT_GREEN : TFT_ORANGE);
  canvas.drawString(sweeping ? "SWEEP" : "MANUAL", 4, 4);
  canvas.setTextColor(TFT_DARKGREY);
  canvas.drawString("SG90 @ G6", w - 60, 4);

  // 角度の数値
  canvas.setTextDatum(top_center);
  canvas.setTextColor(TFT_WHITE);
  canvas.setFont(&fonts::Font4);
  canvas.drawString(String(angle) + " deg", w / 2, 16);
  canvas.setFont(&fonts::Font0);

  // 半円メーター
  int cx = w / 2, cy = 108, r = 52;
  canvas.drawArc(cx, cy, r, r - 2, 180, 360, TFT_DARKGREY);
  for (int a = 0; a <= 180; a += 45) {
    float rad = radians(180 + a);
    canvas.drawLine(cx + cos(rad) * (r - 6), cy + sin(rad) * (r - 6),
                    cx + cos(rad) * r, cy + sin(rad) * r, TFT_DARKGREY);
  }
  float rad = radians(180 + angle);
  canvas.drawWideLine(cx, cy, cx + cos(rad) * (r - 8), cy + sin(rad) * (r - 8), 3, TFT_YELLOW);
  canvas.fillCircle(cx, cy, 4, TFT_YELLOW);

  // 操作ガイド
  canvas.setTextDatum(top_left);
  canvas.setTextColor(TFT_DARKGREY);
  canvas.drawString(",/:+-5 ;.:+-1 123:0/90/180 SPC:sweep", 2, canvas.height() - 10);

  canvas.pushSprite(&M5Cardputer.Display, 0, 0);
}

void setup() {
  auto cfg = M5.config();
  M5Cardputer.begin(cfg, true);
  Serial.begin(115200);
  M5Cardputer.Display.setRotation(0);  // ADVは0で横向き
  canvas.createSprite(M5Cardputer.Display.width(), M5Cardputer.Display.height());

  ledcAttach(SERVO_PIN, SERVO_FREQ, SERVO_RES);
  writeServo(90);
  Serial.println("Servo ready");
}

void loop() {
  M5Cardputer.update();

  if (M5Cardputer.Keyboard.isChange() && M5Cardputer.Keyboard.isPressed()) {
    auto st = M5Cardputer.Keyboard.keysState();
    for (auto c : st.word) {
      int target = angle;
      switch (c) {
        case ',': target -= 5; break;
        case '/': target += 5; break;
        case ';': target += 1; break;
        case '.': target -= 1; break;
        case '1': target = 0; break;
        case '2': target = 90; break;
        case '3': target = 180; break;
        case ' ': sweeping = !sweeping; continue;
        default: continue;
      }
      sweeping = false;  // 手動操作したらスイープは止める
      writeServo(target);
      Serial.printf("angle %d\n", angle);
    }
  }

  // スイープ: 20msごとに1°ずつ往復
  if (sweeping && millis() - lastSweep >= 20) {
    lastSweep = millis();
    int next = angle + sweepDir;
    if (next >= 180 || next <= 0) sweepDir = -sweepDir;
    writeServo(next);
  }

  draw();
  delay(5);
}
