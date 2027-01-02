// Cardputer ADV 踏切プロトタイプ（フェーズ1: 画面・警報音・サーボの連動）
// 配線: EXTヘッダー 4番(GND)→茶, 6番(5VOUT)→赤, 5番(G6)→橙(信号)
// 操作: Space = 列車を接近させる   1 / 2 = 左行き / 右行き
//       A = 自動モード切替           Del = 緊急停止（警報停止・遮断機を上げる）
//       C = 角度調整モード（, / で1°ずつ、Enter で保存して次へ）
//       R = サーボの回転方向を反転（保存される）
#include <M5Cardputer.h>
#include <Preferences.h>

// ---- サーボ設定 ----
const int SERVO_PIN = 6;          // EXTヘッダー 5番ピン (G6)
const int SERVO_FREQ = 50;
const int SERVO_RES = 14;
const int PULSE_MIN_US = 500;
const int PULSE_MAX_US = 2400;
bool servoReverse = false;  // 画面の遮断機（右へ下りる）と実物の向きを合わせる。R キーで切替
const uint32_t STEP_MS = 20;      // 1°動かす間隔（90°で約1.8秒）

// ---- 踏切のタイミング ----
const uint32_t WARN_BEFORE_MS = 3000;  // 警報開始から遮断機が下りるまで
const uint32_t TRAIN_MS = 3000;        // 列車が通過する時間
const uint32_t BLINK_MS = 500;         // 警報灯の点滅・警報音の間隔
const uint32_t AUTO_INTERVAL_MS = 15000;  // 自動モードで次の列車までの待ち時間

enum State { IDLE, WARNING, LOWERING, CLOSED, RAISING, CALIB };
const char* STATE_NAME[] = {"IDLE", "WARNING", "LOWERING", "CLOSED", "RAISING", "CALIB"};

M5Canvas canvas;
Preferences prefs;

State state = IDLE;
uint32_t stateSince = 0;
int upAngle = 90;     // 遮断機が上がっている角度
int downAngle = 0;    // 遮断機が下りている角度
int angle = 90;       // 今の角度
int target = 90;      // 目標の角度
uint32_t lastStep = 0;

bool warning = false;
bool lampPhase = false;
uint32_t lastBlink = 0;

int dir = 1;          // 1 = 右行き, -1 = 左行き
bool autoMode = false;
uint32_t idleSince = 0;

int calibStep = 0;    // 0 = 下りの角度, 1 = 上りの角度

// ---------- サーボ ----------
void writeServo(int deg) {
  deg = constrain(deg, 0, 180);
  int outDeg = servoReverse ? 180 - deg : deg;
  uint32_t us = map(outDeg, 0, 180, PULSE_MIN_US, PULSE_MAX_US);
  ledcWrite(SERVO_PIN, (uint32_t)((uint64_t)us * ((1 << SERVO_RES) - 1) / 20000));
}

void updateServo() {
  if (angle == target || millis() - lastStep < STEP_MS) return;
  lastStep = millis();
  angle += (target > angle) ? 1 : -1;
  writeServo(angle);
}

// ---------- 状態 ----------
void setState(State s) {
  state = s;
  stateSince = millis();
  if (s == IDLE) idleSince = millis();
  Serial.printf("state %s\n", STATE_NAME[s]);
}

void setWarning(bool on) {
  warning = on;
  lastBlink = 0;  // すぐに1回目を鳴らす
}

void startTrain() {
  if (state != IDLE) return;
  setWarning(true);
  setState(WARNING);
}

void emergencyStop() {
  setWarning(false);
  target = upAngle;
  setState(IDLE);
}

void updateState() {
  uint32_t t = millis() - stateSince;
  switch (state) {
    case IDLE:
      if (autoMode && millis() - idleSince >= AUTO_INTERVAL_MS) startTrain();
      break;
    case WARNING:
      if (t >= WARN_BEFORE_MS) { target = downAngle; setState(LOWERING); }
      break;
    case LOWERING:
      if (angle == target) setState(CLOSED);
      break;
    case CLOSED:
      if (t >= TRAIN_MS) { target = upAngle; setState(RAISING); }
      break;
    case RAISING:
      if (angle == target) { setWarning(false); setState(IDLE); }
      break;
    case CALIB:
      break;
  }
}

// ---------- 警報（音と点滅） ----------
void updateWarning() {
  if (!warning) return;
  if (lastBlink == 0 || millis() - lastBlink >= BLINK_MS) {
    lastBlink = millis();
    lampPhase = !lampPhase;
    M5Cardputer.Speaker.tone(lampPhase ? 760 : 700, 120);  // カン・カン
  }
}

// ---------- 画面 ----------
void drawScene() {
  canvas.fillSprite(0x8E5F);  // 空色
  int w = canvas.width(), h = canvas.height();

  // 地面と線路
  canvas.fillRect(0, h - 26, w, 26, 0x8410);
  canvas.drawFastHLine(0, h - 20, w, TFT_DARKGREY);
  canvas.drawFastHLine(0, h - 8, w, TFT_DARKGREY);

  // 列車（CLOSED の間に横切る）
  if (state == CLOSED) {
    float p = min(1.0f, (millis() - stateSince) / (float)TRAIN_MS);
    int tw = 150;
    int x = dir > 0 ? (int)(-tw + p * (w + tw)) : (int)(w - p * (w + tw));
    canvas.fillRoundRect(x, h - 44, tw, 34, 6, TFT_WHITE);
    canvas.fillRect(x, h - 22, tw, 4, 0x0400);
    for (int i = 0; i < 4; i++) canvas.fillRect(x + 12 + i * 34, h - 38, 20, 9, 0x2124);
  }

  // 柱
  int px = 52;
  canvas.fillRect(px - 3, 18, 6, h - 40, TFT_LIGHTGREY);

  // 踏切警標（×）
  for (int i = -1; i <= 1; i += 2)
    canvas.drawWideLine(px - 22, 14 - i * 8 + 8, px + 22, 14 + i * 8 + 8, 5, TFT_YELLOW);

  // 警報灯
  canvas.fillRoundRect(px - 32, 34, 64, 6, 2, TFT_BLACK);
  uint16_t on = TFT_RED, off = 0x5000;
  bool l1 = warning && lampPhase, l2 = warning && !lampPhase;
  canvas.fillCircle(px - 22, 50, 12, TFT_BLACK);
  canvas.fillCircle(px + 22, 50, 12, TFT_BLACK);
  canvas.fillCircle(px - 22, 50, 8, l1 ? on : off);
  canvas.fillCircle(px + 22, 50, 8, l2 ? on : off);

  // 方向指示器
  uint16_t ac = warning ? TFT_WHITE : 0x4208;
  canvas.fillRoundRect(px - 14, 66, 28, 12, 2, TFT_BLACK);
  int ax = px, ay = 72;
  canvas.drawFastHLine(ax - 8, ay, 16, ac);
  if (dir > 0) canvas.fillTriangle(ax + 9, ay, ax + 3, ay - 4, ax + 3, ay + 4, ac);
  else         canvas.fillTriangle(ax - 9, ay, ax - 3, ay - 4, ax - 3, ay + 4, ac);

  // 遮断機（今のサーボ角度を、上=垂直・下=水平として描く）
  int bx = px + 6, by = h - 34;
  canvas.fillRect(bx - 6, by - 6, 12, 12, TFT_BLACK);
  int span = upAngle - downAngle;
  float k = span == 0 ? 0 : (float)(angle - downAngle) / span;  // 0=下, 1=上
  float rad = radians(-90.0f * constrain(k, 0.0f, 1.0f));
  int len = 160;
  int ex = bx + cos(rad) * len, ey = by + sin(rad) * len;
  canvas.drawWideLine(bx, by, ex, ey, 4, TFT_YELLOW);
  for (int i = 1; i < 8; i += 2) {  // 黒い縞
    float a = i / 8.0f, b = (i + 1) / 8.0f;
    canvas.drawWideLine(bx + (ex - bx) * a, by + (ey - by) * a, bx + (ex - bx) * b, by + (ey - by) * b, 4, TFT_BLACK);
  }
}

void drawInfo() {
  int w = canvas.width();
  canvas.setFont(&fonts::Font0);
  canvas.setTextSize(1);
  canvas.setTextDatum(top_right);

  canvas.fillRoundRect(w - 96, 2, 94, 46, 4, TFT_BLACK);
  canvas.setTextColor(state == IDLE ? TFT_GREEN : TFT_YELLOW);
  canvas.drawString(STATE_NAME[state], w - 6, 6);
  canvas.setTextColor(TFT_WHITE);
  canvas.drawString(String(angle) + " deg", w - 6, 18);
  canvas.setTextColor(autoMode ? TFT_CYAN : TFT_LIGHTGREY);
  canvas.drawString(String(autoMode ? "AUTO " : "MANUAL ") + (dir > 0 ? ">" : "<"), w - 6, 30);

  if (state == CALIB) {
    canvas.fillRoundRect(w - 150, 52, 148, 40, 4, TFT_BLACK);
    canvas.setTextColor(TFT_YELLOW);
    canvas.drawString(calibStep == 0 ? "SET DOWN angle" : "SET UP angle", w - 6, 56);
    canvas.setTextColor(TFT_WHITE);
    canvas.drawString(", / : -1/+1  Enter: save", w - 6, 70);
  }

  canvas.setTextDatum(bottom_left);
  canvas.setTextColor(TFT_WHITE);
  canvas.drawString("SPC:train 1/2:dir A:auto Del:stop C:adj R:rev", 2, canvas.height() - 1);
}

// ---------- 角度調整 ----------
void enterCalib() {
  if (state != IDLE) return;
  setWarning(false);
  calibStep = 0;
  target = downAngle;
  setState(CALIB);
}

void calibKey(char c, bool enter) {
  int& a = calibStep == 0 ? downAngle : upAngle;
  if (c == ',') a = max(0, a - 1);
  if (c == '/') a = min(180, a + 1);
  target = a;
  if (enter) {
    prefs.putInt(calibStep == 0 ? "down" : "up", a);
    Serial.printf("saved %s=%d\n", calibStep == 0 ? "down" : "up", a);
    M5Cardputer.Speaker.tone(1500, 60);
    if (calibStep == 0) { calibStep = 1; target = upAngle; }
    else { target = upAngle; setState(IDLE); }
  }
}

// ---------- メイン ----------
void setup() {
  auto cfg = M5.config();
  M5Cardputer.begin(cfg, true);
  Serial.begin(115200);
  M5Cardputer.Display.setRotation(0);  // ADVは0で横向き
  canvas.createSprite(M5Cardputer.Display.width(), M5Cardputer.Display.height());
  M5Cardputer.Speaker.setVolume(110);

  prefs.begin("crossing", false);
  upAngle = prefs.getInt("up", 90);
  downAngle = prefs.getInt("down", 0);
  servoReverse = prefs.getBool("rev", false);

  ledcAttach(SERVO_PIN, SERVO_FREQ, SERVO_RES);
  angle = target = upAngle;
  writeServo(angle);
  setState(IDLE);
  Serial.printf("Crossing ready up=%d down=%d rev=%d\n", upAngle, downAngle, servoReverse);
}

void loop() {
  M5Cardputer.update();

  if (M5Cardputer.BtnA.wasPressed()) startTrain();

  if (M5Cardputer.Keyboard.isChange() && M5Cardputer.Keyboard.isPressed()) {
    auto st = M5Cardputer.Keyboard.keysState();
    if (state == CALIB) {
      if (st.del) { target = upAngle; setState(IDLE); }
      else {
        for (auto c : st.word) calibKey(c, false);
        if (st.enter) calibKey(0, true);
      }
    } else {
      if (st.del) emergencyStop();
      for (auto c : st.word) {
        switch (c) {
          case ' ': startTrain(); break;
          case '1': dir = -1; break;
          case '2': dir = 1; break;
          case 'a': case 'A':
            autoMode = !autoMode;
            idleSince = millis();
            M5Cardputer.Speaker.tone(autoMode ? 1800 : 1200, 60);
            break;
          case 'c': case 'C': enterCalib(); break;
          case 'r': case 'R':
            if (state != IDLE) break;
            servoReverse = !servoReverse;
            prefs.putBool("rev", servoReverse);
            writeServo(angle);  // 新しい向きで今の角度に合わせ直す
            M5Cardputer.Speaker.tone(servoReverse ? 1800 : 1200, 60);
            Serial.printf("reverse %d\n", servoReverse);
            break;
        }
      }
    }
  }

  updateState();
  updateServo();
  updateWarning();

  drawScene();
  drawInfo();
  canvas.pushSprite(&M5Cardputer.Display, 0, 0);
  delay(5);
}
