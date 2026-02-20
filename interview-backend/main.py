import os
import shutil
from fastapi import FastAPI, UploadFile, File
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
import speech_recognition as sr
import google.generativeai as genai
from gtts import gTTS
from pydub import AudioSegment
from dotenv import load_dotenv

# Load API Key
load_dotenv()
genai.configure(api_key=os.getenv("GEMINI_API_KEY"))
model = genai.GenerativeModel('models/gemini-2.5-flash')
# 🔴 CRITICAL: SET FFMPEG PATH MANUALLY IF NOT FOUND
# If you extracted ffmpeg to C:\ffmpeg, keep these. If not, change the path!
AudioSegment.converter = r"C:\ffmpeg\bin\ffmpeg.exe"
AudioSegment.ffmpeg = r"C:\ffmpeg\bin\ffmpeg.exe"
AudioSegment.ffprobe = r"C:\ffmpeg\bin\ffprobe.exe"

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.post("/process-audio")
async def process_audio(file: UploadFile = File(...)):
    print(f"1. Connection received! Processing file: {file.filename}")
    
    # Save M4A
    input_filename = "input_audio.m4a"
    wav_filename = "converted_input.wav"
    
    with open(input_filename, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    print("2. File saved to disk.")

    # Convert M4A -> WAV
    print("3. Starting FFmpeg conversion...")
    try:
        sound = AudioSegment.from_file(input_filename)
        sound.export(wav_filename, format="wav")
        print("4. FFmpeg conversion SUCCESS!")
    except Exception as e:
        print(f"❌ FFMPEG ERROR: {e}")
        return {"error": f"FFmpeg failed: {str(e)}"}

    # Speech to Text
    print("5. Sending to Google Speech-to-Text...")
    recognizer = sr.Recognizer()
    user_text = ""
    try:
        with sr.AudioFile(wav_filename) as source:
            audio_data = recognizer.record(source)
            user_text = recognizer.recognize_google(audio_data)
            print(f"6. User said: {user_text}")
    except Exception as e:
        print(f"❌ STT Error: {e}")
        user_text = ""

    # Gemini
    print("7. Asking Gemini...")
    if user_text:
        try:
            response = model.generate_content(f"User said: {user_text}. Reply in 1 sentence.")
            ai_text = response.text.replace("*", "")
        except Exception as e:
             print(f"❌ Gemini Error: {e}")
             ai_text = "I am having trouble thinking."
    else:
        ai_text = "I couldn't hear you."
    
    print(f"8. AI Response: {ai_text}")

    # TTS
    print("9. Generating Audio response...")
    tts = gTTS(text=ai_text, lang='en')
    tts.save("response.mp3")
    print("10. Sending audio back!")

    return FileResponse("response.mp3", media_type="audio/mpeg")

@app.get("/get-audio")
def get_audio():
    return FileResponse("response.mp3", media_type="audio/mpeg")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="100.129.163.175", port=8000)