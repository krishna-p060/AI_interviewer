import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ActivityIndicator, SafeAreaView, StatusBar } from 'react-native';
import { Audio } from 'expo-av';

export default function App() {
  const [recording, setRecording] = useState();
  const [sound, setSound] = useState();
  const [status, setStatus] = useState("Ready to Begin");
  const [loading, setLoading] = useState(false);
  const [interviewStarted, setInterviewStarted] = useState(false);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);

  // 🔴 IMPORTANT: Ensure this matches the IP where your FastAPI backend is running!
  const SERVER_URL = "http://192.168.11.195:8000"; 

  // --- 1. NEW: Start Interview Flow ---
  async function beginInterview() {
    setLoading(true);
    setStatus("Connecting to Interviewer... 🤖");
    
    try {
      const response = await fetch(`${SERVER_URL}/start-interview`, {
        method: 'POST',
      });

      if (response.status === 200) {
        setInterviewStarted(true);
        setStatus("Interviewer is speaking... 🔊");
        playResponse(); // Play the first question
      } else {
        setStatus("Server Error ❌");
        setLoading(false);
      }
    } catch (error) {
      console.error("Start Error:", error);
      setStatus("Connection Failed ⚠️");
      setLoading(false);
    }
  }

  // --- 2. Recording Flow ---
  async function startRecording() {
    try {
      if (sound) {
        await sound.unloadAsync();
        setSound(null);
      }

      const permission = await Audio.requestPermissionsAsync();
      if (permission.status === 'granted') {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: true,
          playsInSilentModeIOS: true,
        });

        console.log('Starting recording..');
        const { recording } = await Audio.Recording.createAsync(
           Audio.RecordingOptionsPresets.HIGH_QUALITY
        );
        setRecording(recording);
        setStatus("Listening... 🎙️");
      } else {
        setStatus("Microphone permission missing");
      }
    } catch (err) {
      console.error('Failed to start recording', err);
    }
  }

  async function stopRecording() {
    if (!recording) return;
    
    setStatus("Processing Answer... 🧠");
    setRecording(undefined);
    await recording.stopAndUnloadAsync();
    const uri = recording.getURI(); 
    
    uploadAudio(uri);
  }

  // --- 3. Upload Flow ---
  async function uploadAudio(uri) {
    setLoading(true);

    try {
      const formData = new FormData();
      formData.append('file', {
        uri: uri,
        name: 'recording.m4a', 
        type: 'audio/m4a',    
      });

      const response = await fetch(`${SERVER_URL}/process-audio`, {
        method: 'POST',
        body: formData,
      });

      if (response.status === 200) {
        setStatus("Interviewer is speaking... 🔊");
        playResponse(); 
      } else {
        setStatus("Server Error ❌");
        setLoading(false);
      }
    } catch (error) {
      console.error("Upload Error:", error);
      setStatus("Connection Failed ⚠️");
      setLoading(false);
    }
  }

  // --- 4. Audio Playback Flow ---
  async function playResponse() {
    try {
      setIsAiSpeaking(true);
      // Fetch audio with a random query param to avoid caching previous turns
      const { sound: playbackObject } = await Audio.Sound.createAsync(
        { uri: `${SERVER_URL}/get-audio?rnd=${Math.random()}` },
        { shouldPlay: true }
      );
      
      setSound(playbackObject);
      
      playbackObject.setOnPlaybackStatusUpdate((status) => {
        if (status.didJustFinish) {
          setStatus("Your Turn: Tap to Answer 🎤");
          setLoading(false);
          setIsAiSpeaking(false);
        }
      });

    } catch (error) {
      console.log("Playback Error:", error);
      setStatus("Playback Error ❌");
      setLoading(false);
      setIsAiSpeaking(false);
    }
  }

  // --- Dynamic UI Styles based on State ---
  const getCircleStyle = () => {
    if (loading && !isAiSpeaking) return styles.thinking;
    if (recording) return styles.recording;
    if (isAiSpeaking) return styles.speaking;
    return styles.idle;
  };

  const getEmoji = () => {
    if (loading && !isAiSpeaking) return null;
    if (isAiSpeaking) return "🔊";
    if (recording) return "🛑";
    return "🎙️";
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      
      <View style={styles.header}>
        <Text style={styles.title}>SST Admission</Text>
        <Text style={styles.subtitle}>Mathematics Interview</Text>
      </View>
      
      <View style={styles.centerStage}>
        {/* Visual Indicator */}
        <View style={[styles.circle, getCircleStyle()]}>
          {loading && !isAiSpeaking ? (
            <ActivityIndicator size="large" color="#4DABF7" />
          ) : (
            <Text style={styles.icon}>{getEmoji()}</Text>
          )}
        </View>

        <Text style={styles.status}>{status}</Text>
      </View>

      <View style={styles.controls}>
        {!interviewStarted ? (
          <TouchableOpacity
            style={[styles.button, styles.primaryButton]}
            onPress={beginInterview}
            disabled={loading}
          >
            <Text style={styles.buttonText}>Begin Interview</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[
              styles.button, 
              recording ? styles.stopButton : styles.recordButton,
              (loading || isAiSpeaking) && styles.disabledButton // Disable mic when AI is talking or thinking
            ]}
            onPress={recording ? stopRecording : startRecording}
            disabled={loading || isAiSpeaking}
          >
            <Text style={styles.buttonText}>
              {recording ? "Stop & Submit Answer" : "Tap to Speak"}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#0A0A0A', 
    justifyContent: 'space-between' 
  },
  header: {
    alignItems: 'center',
    marginTop: 60,
  },
  title: { 
    fontSize: 32, 
    fontWeight: '800', 
    color: '#FFFFFF',
    letterSpacing: 1,
  },
  subtitle: {
    fontSize: 16,
    color: '#888888',
    marginTop: 8,
    fontWeight: '500',
    textTransform: 'uppercase',
  },
  centerStage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  circle: { 
    width: 180, 
    height: 180, 
    borderRadius: 90, 
    justifyContent: 'center', 
    alignItems: 'center', 
    marginBottom: 40, 
    borderWidth: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 15,
    elevation: 10,
  },
  idle: { 
    borderColor: '#333333', 
    backgroundColor: '#1A1A1A' 
  },
  recording: { 
    borderColor: '#FF4757', 
    backgroundColor: '#FF475720',
    shadowColor: "#FF4757",
  },
  thinking: { 
    borderColor: '#4DABF7', 
    backgroundColor: '#4DABF720',
    shadowColor: "#4DABF7",
  },
  speaking: {
    borderColor: '#2ED573',
    backgroundColor: '#2ED57320',
    shadowColor: "#2ED573",
  },
  icon: { 
    fontSize: 70 
  },
  status: { 
    fontSize: 20, 
    color: '#E0E0E0', 
    fontWeight: '600'
  },
  controls: {
    paddingHorizontal: 30,
    paddingBottom: 60,
  },
  button: { 
    paddingVertical: 18, 
    borderRadius: 30, 
    alignItems: 'center',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 5,
  },
  primaryButton: {
    backgroundColor: '#4DABF7',
  },
  recordButton: {
    backgroundColor: '#2ED573',
  },
  stopButton: {
    backgroundColor: '#FF4757',
  },
  disabledButton: {
    backgroundColor: '#333333',
    opacity: 0.7,
  },
  buttonText: { 
    color: '#FFFFFF', 
    fontSize: 18, 
    fontWeight: '700',
    letterSpacing: 0.5,
  }
});