import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import * as Speech from 'expo-speech';
import { api } from '../../../src/services/api';
import { useSettings } from '../../../src/contexts/SettingsContext';

interface Option {
  option_id: string;
  text: string;
  image_base64?: string;
  audio_base64?: string;
  is_correct: boolean;
}

interface Question {
  question_id: string;
  category_id: string;
  text: string;
  description?: string;
  image_base64?: string;
  audio_base64?: string;
  options: Option[];
  audio_translations?: Record<string, string>;
}

export default function QuestionScreen() {
  const router = useRouter();
  const { id, categoryId, index, total } = useLocalSearchParams<{
    id: string;
    categoryId: string;
    index: string;
    total: string;
  }>();
  const { settings } = useSettings();
  
  const [question, setQuestion] = useState<Question | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [correctOptionId, setCorrectOptionId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  const currentIndex = parseInt(index || '0', 10);
  const totalQuestions = parseInt(total || '1', 10);

  useEffect(() => {
    fetchQuestion();
    return () => {
      // Cleanup audio
      if (sound) {
        sound.unloadAsync();
      }
      Speech.stop();
    };
  }, [id]);

  const fetchQuestion = async () => {
    setIsLoading(true);
    setSelectedOption(null);
    setShowResult(false);
    try {
      const response = await api.get(`/questions/${id}`);
      setQuestion(response.data);
    } catch (error) {
      console.error('Failed to fetch question:', error);
      Alert.alert('Error', 'Failed to load question');
    } finally {
      setIsLoading(false);
    }
  };

  const playTTS = async (text: string) => {
    if (!settings.tts_enabled) return;
    
    try {
      await Speech.stop();
      await Speech.speak(text, {
        language: settings.selected_language,
        rate: 0.9,
        pitch: 1.0,
      });
    } catch (error) {
      console.error('TTS error:', error);
    }
  };

  const playUploadedAudio = async (base64Audio: string) => {
    if (!settings.uploaded_audio_enabled) return;
    
    try {
      if (sound) {
        await sound.unloadAsync();
      }
      
      setIsPlayingAudio(true);
      
      // Create audio from base64
      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: `data:audio/mp3;base64,${base64Audio}` },
        { shouldPlay: true }
      );
      
      setSound(newSound);
      
      newSound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          setIsPlayingAudio(false);
        }
      });
    } catch (error) {
      console.error('Audio playback error:', error);
      setIsPlayingAudio(false);
    }
  };

  const handlePlayAudio = () => {
    if (!question) return;
    
    // Check for uploaded audio in selected language
    const translatedAudio = question.audio_translations?.[settings.selected_language];
    if (translatedAudio && settings.uploaded_audio_enabled) {
      playUploadedAudio(translatedAudio);
    } else if (question.audio_base64 && settings.uploaded_audio_enabled) {
      playUploadedAudio(question.audio_base64);
    } else if (settings.tts_enabled) {
      playTTS(question.text);
    }
  };

  const handleOptionPress = (optionId: string) => {
    if (showResult) return;
    setSelectedOption(optionId);
  };

  const handleSubmit = async () => {
    if (!selectedOption || !question) return;
    
    setIsSubmitting(true);
    try {
      const response = await api.post('/answers/submit', {
        question_id: question.question_id,
        selected_option_id: selectedOption,
      });
      
      setIsCorrect(response.data.is_correct);
      setCorrectOptionId(response.data.correct_option_id);
      setShowResult(true);
    } catch (error) {
      console.error('Submit error:', error);
      Alert.alert('Error', 'Failed to submit answer');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNext = async () => {
    if (currentIndex < totalQuestions - 1) {
      // Fetch next question
      try {
        const response = await api.get(`/questions/category/${categoryId}`);
        const questions = response.data;
        const nextQuestion = questions[currentIndex + 1];
        if (nextQuestion) {
          router.replace(
            `/(main)/question/${nextQuestion.question_id}?categoryId=${categoryId}&index=${currentIndex + 1}&total=${totalQuestions}`
          );
        }
      } catch (error) {
        router.back();
      }
    } else {
      // Test complete
      Alert.alert(
        'Test Complete!',
        'You have completed all questions in this category.',
        [{ text: 'OK', onPress: () => router.back() }]
      );
    }
  };

  const getOptionStyle = (optionId: string) => {
    if (!showResult) {
      return selectedOption === optionId ? styles.optionSelected : styles.option;
    }
    
    if (optionId === correctOptionId) {
      return styles.optionCorrect;
    }
    
    if (optionId === selectedOption && !isCorrect) {
      return styles.optionWrong;
    }
    
    return styles.option;
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4F46E5" />
        </View>
      </SafeAreaView>
    );
  }

  if (!question) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.errorText}>Question not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="close" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.progress}>
          {currentIndex + 1} / {totalQuestions}
        </Text>
        <TouchableOpacity onPress={handlePlayAudio} style={styles.audioButton}>
          <Ionicons
            name={isPlayingAudio ? 'volume-high' : 'volume-medium'}
            size={24}
            color={isPlayingAudio ? '#4F46E5' : '#FFFFFF'}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.progressBarContainer}>
        <View
          style={[
            styles.progressBar,
            { width: `${((currentIndex + 1) / totalQuestions) * 100}%` },
          ]}
        />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.questionContainer}>
          <Text style={styles.questionText}>{question.text}</Text>
          
          {question.image_base64 && (
            <Image
              source={{ uri: `data:image/jpeg;base64,${question.image_base64}` }}
              style={styles.questionImage}
              resizeMode="contain"
            />
          )}
          
          {question.description && !showResult && (
            <Text style={styles.descriptionText}>{question.description}</Text>
          )}
        </View>

        <View style={styles.optionsContainer}>
          {question.options.map((option, index) => (
            <TouchableOpacity
              key={option.option_id}
              style={getOptionStyle(option.option_id)}
              onPress={() => handleOptionPress(option.option_id)}
              disabled={showResult}
            >
              <View style={styles.optionContent}>
                <View style={styles.optionLetter}>
                  <Text style={styles.optionLetterText}>
                    {String.fromCharCode(65 + index)}
                  </Text>
                </View>
                <View style={styles.optionTextContainer}>
                  <Text style={styles.optionText}>{option.text}</Text>
                  {option.image_base64 && (
                    <Image
                      source={{ uri: `data:image/jpeg;base64,${option.image_base64}` }}
                      style={styles.optionImage}
                      resizeMode="contain"
                    />
                  )}
                </View>
                {showResult && option.option_id === correctOptionId && (
                  <Ionicons name="checkmark-circle" size={24} color="#10B981" />
                )}
                {showResult && option.option_id === selectedOption && !isCorrect && option.option_id !== correctOptionId && (
                  <Ionicons name="close-circle" size={24} color="#EF4444" />
                )}
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {showResult && question.description && (
          <View style={styles.explanationContainer}>
            <Text style={styles.explanationTitle}>Explanation</Text>
            <Text style={styles.explanationText}>{question.description}</Text>
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        {!showResult ? (
          <TouchableOpacity
            style={[
              styles.submitButton,
              (!selectedOption || isSubmitting) && styles.buttonDisabled,
            ]}
            onPress={handleSubmit}
            disabled={!selectedOption || isSubmitting}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.submitButtonText}>Submit Answer</Text>
            )}
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.nextButton} onPress={handleNext}>
            <Text style={styles.nextButtonText}>
              {currentIndex < totalQuestions - 1 ? 'Next Question' : 'Finish'}
            </Text>
            <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: '#EF4444',
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  progress: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  audioButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressBarContainer: {
    height: 4,
    backgroundColor: '#374151',
    marginHorizontal: 16,
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#4F46E5',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 100,
  },
  questionContainer: {
    marginBottom: 24,
  },
  questionText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#FFFFFF',
    lineHeight: 28,
  },
  questionImage: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    marginTop: 16,
    backgroundColor: '#1F2937',
  },
  descriptionText: {
    fontSize: 14,
    color: '#9CA3AF',
    marginTop: 12,
    lineHeight: 20,
  },
  optionsContainer: {
    gap: 12,
  },
  option: {
    backgroundColor: '#1F2937',
    borderRadius: 12,
    padding: 16,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  optionSelected: {
    backgroundColor: '#1F2937',
    borderRadius: 12,
    padding: 16,
    borderWidth: 2,
    borderColor: '#4F46E5',
  },
  optionCorrect: {
    backgroundColor: '#065F46',
    borderRadius: 12,
    padding: 16,
    borderWidth: 2,
    borderColor: '#10B981',
  },
  optionWrong: {
    backgroundColor: '#7F1D1D',
    borderRadius: 12,
    padding: 16,
    borderWidth: 2,
    borderColor: '#EF4444',
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  optionLetter: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#374151',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  optionLetterText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  optionTextContainer: {
    flex: 1,
  },
  optionText: {
    fontSize: 16,
    color: '#FFFFFF',
    lineHeight: 22,
  },
  optionImage: {
    width: '100%',
    height: 100,
    borderRadius: 8,
    marginTop: 8,
  },
  explanationContainer: {
    backgroundColor: '#1F2937',
    borderRadius: 12,
    padding: 16,
    marginTop: 24,
  },
  explanationTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4F46E5',
    marginBottom: 8,
  },
  explanationText: {
    fontSize: 14,
    color: '#D1D5DB',
    lineHeight: 20,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 16,
    backgroundColor: '#121212',
    borderTopWidth: 1,
    borderTopColor: '#1F2937',
  },
  submitButton: {
    backgroundColor: '#4F46E5',
    borderRadius: 12,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  nextButton: {
    flexDirection: 'row',
    backgroundColor: '#4F46E5',
    borderRadius: 12,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
  },
  nextButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginRight: 8,
  },
});
