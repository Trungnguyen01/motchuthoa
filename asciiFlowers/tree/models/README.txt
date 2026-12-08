Đặt file hand_landmarker.task vào thư mục này để trang tải model từ chính GitHub Pages
(nhanh và ổn định hơn tải từ Google). Tải về bằng PowerShell, chạy trong thư mục gốc của project:

  Invoke-WebRequest "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task" -OutFile "tree\models\hand_landmarker.task"

Nếu không có file này, trang vẫn chạy và tự tải model từ Google.
