import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { Audio } from 'expo-av';
import { Image } from 'expo-image'; // Optional if you have images, otherwise View is fine

export default function App() {
  const [recording, setRecording] = useState();
  const [sound, setSound] = useState();
  const [status, setStatus] = useState("Tap to Start Interview");
  const [loading, setLoading] = useState(false);

  // 🔴 REPLACE WITH YOUR IP ADDRESS (Run 'ipconfig' or 'ifconfig' on PC)
  const SERVER_URL = "http://100.129.163.175:8000"; 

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
        setStatus("Permission missing");
      }
    } catch (err) {
      console.error('Failed to start recording', err);
    }
  }

  async function stopRecording() {
    if (!recording) return;
    
    setStatus("Processing... 🧠");
    setRecording(undefined);
    await recording.stopAndUnloadAsync();
    const uri = recording.getURI(); 
    console.log('Recording stored at', uri);
    
    uploadAudio(uri);
  }

  async function uploadAudio(uri) {
    setLoading(true);

    try {
      // 1. Prepare Form Data (The Modern Way)
      const formData = new FormData();
      formData.append('file', {
        uri: uri,
        name: 'recording.m4a', // Phone records in m4a
        type: 'audio/m4a',     // Mime type
      });

      // 2. Use standard FETCH instead of FileSystem.uploadAsync
      const response = await fetch(`${SERVER_URL}/process-audio`, {
        method: 'POST',
        body: formData,
        // NOTE: Do NOT set 'Content-Type': 'multipart/form-data' manually.
        // The fetch engine sets it automatically with the correct boundary.
      });

      console.log("Server status:", response.status);

      if (response.status === 200) {
        setStatus("Playing Reply... 🔊");
        playResponse(); 
      } else {
        setStatus("Server Error ❌");
        const errorText = await response.text();
        console.log("Server Error Details:", errorText);
        setLoading(false);
      }

    } catch (error) {
      console.error("Upload Error:", error);
      setStatus("Connection Failed ⚠️");
      setLoading(false);
    }
  }

  async function playResponse() {
    try {
      // Fetch audio with a random query param to avoid caching
      const { sound: playbackObject } = await Audio.Sound.createAsync(
        { uri: `${SERVER_URL}/get-audio?rnd=${Math.random()}` },
        { shouldPlay: true }
      );
      
      setSound(playbackObject);
      
      playbackObject.setOnPlaybackStatusUpdate((status) => {
        if (status.didJustFinish) {
          setStatus("Tap to Reply 🎤");
          setLoading(false);
        }
      });

    } catch (error) {
      console.log("Playback Error:", error);
      setStatus("Playback Error ❌");
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>InterviewBetter</Text>
      
      {/* Visual Indicator */}
      <View style={[styles.circle, loading ? styles.thinking : (recording ? styles.recording : styles.idle)]}>
        {loading ? <ActivityIndicator size="large" color="#fff" /> : 
         <Text style={styles.icon}>{recording ? "🛑" : "🎙️"}</Text>
        }
      </View>

      <Text style={styles.status}>{status}</Text>

      <TouchableOpacity
        style={styles.button}
        onPress={recording ? stopRecording : startRecording}
        disabled={loading}
      >
        <Text style={styles.buttonText}>
          {recording ? "Stop Recording" : "Start Speaking"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 28, fontWeight: 'bold', color: '#fff', marginBottom: 50 },
  circle: { width: 150, height: 150, borderRadius: 75, justifyContent: 'center', alignItems: 'center', marginBottom: 30, borderWidth: 2 },
  idle: { borderColor: '#4caf50', backgroundColor: '#1b1b1b' },
  recording: { borderColor: '#f44336', backgroundColor: '#3e1a1a' },
  thinking: { borderColor: '#2196f3', backgroundColor: '#1a233e' },
  icon: { fontSize: 60 },
  status: { fontSize: 18, color: '#ccc', marginBottom: 20 },
  button: { backgroundColor: '#333', paddingVertical: 15, paddingHorizontal: 40, borderRadius: 30 },
  buttonText: { color: '#fff', fontSize: 18, fontWeight: '600' }
});