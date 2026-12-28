# micro:bit 60秒タイマー (MicroPython)
#   A ボタン : スタート / 一時停止 / 再開
#   B ボタン : リセット
# 表示:
#   待機中     -> "A" を表示
#   動作中     -> 進捗バー (25 個の LED)。1 秒ごとに LED が 1 個ずつ変わる
#                  1〜25 秒 : 1 個ずつ「弱」で点灯
#                 26〜50 秒 : 先頭から 1 個ずつ「中」に変わる
#                 51〜60 秒 : 先頭から 1 個ずつ「強」に変わる (60 秒で 10 個目まで)
#   終了       -> チェックマークが点滅
from microbit import *

TOTAL = 60  # 秒

IDLE, RUNNING, PAUSED, DONE = 0, 1, 2, 3
LEVELS = (1, 4, 9)  # 弱 / 中 / 強 の明るさ


def progress_image(sec):
    img = Image(5, 5)
    for i in range(25):
        b = 0
        for n, lv in enumerate(LEVELS):
            if sec >= 25 * n + i + 1:  # この段階で i 番目の LED に到達済み
                b = lv
        img.set_pixel(i % 5, i // 5, b)
    return img


state = IDLE
start = 0          # 計測開始時刻 (一時停止分を補正済み)
paused_elapsed = 0
last_sec = -1
display.show("A")

while True:
    a = button_a.was_pressed()
    b = button_b.was_pressed()

    if b:
        state = IDLE
        last_sec = -1
        display.show("A")
        print("reset")
        continue

    if state == IDLE:
        if a:
            start = running_time()
            state = RUNNING
            print("start")

    elif state == RUNNING:
        if a:
            paused_elapsed = running_time() - start
            state = PAUSED
            display.show(Image("90009:90009:90009:90009:90009"))  # 一時停止マーク
            print("pause")
            continue

        elapsed = running_time() - start
        sec = elapsed // 1000
        remaining = TOTAL - sec

        if remaining <= 0:
            state = DONE
            display.show(progress_image(TOTAL))  # 60 秒時点の表示を見せる
            sleep(1000)
            print("done")
            continue

        if sec != last_sec:
            last_sec = sec
            print(sec)
            display.show(progress_image(sec))

    elif state == PAUSED:
        if a:
            start = running_time() - paused_elapsed
            state = RUNNING
            last_sec = -1  # 再開時にすぐ数字を表示し直す
            print("resume")

    elif state == DONE:
        display.show(Image.YES)
        sleep(300)
        display.clear()
        sleep(300)
        continue

    sleep(20)
