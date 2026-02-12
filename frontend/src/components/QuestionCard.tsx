import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Question, Option } from '../types';
import { AudioButton } from './AudioButton';

interface QuestionCardProps {
  question: Question;
  questionNumber: number;
  totalQuestions: number;
  selectedOptionId: string | null;
  onSelectOption: (optionId: string) => void;
  showResult: boolean;
  showExplanation: boolean;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onReport: () => void;
  mode: 'practice' | 'test' | 'official';
}

export const QuestionCard: React.FC<QuestionCardProps> = ({
  question,
  questionNumber,
  totalQuestions,
  selectedOptionId,
  onSelectOption,
  showResult,
  showExplanation,
  isBookmarked,
  onToggleBookmark,
  onReport,
  mode,
}) => {
  const getOptionStyle = (option: Option) => {
    if (!showResult || !selectedOptionId) {
      return option.id === selectedOptionId ? styles.optionSelected : styles.option;
    }

    if (option.is_correct) {
      return styles.optionCorrect;
    }
    if (option.id === selectedOptionId && !option.is_correct) {
      return styles.optionIncorrect;
    }
    return styles.option;
  };

  const getOptionIcon = (option: Option) => {
    if (!showResult || !selectedOptionId) {
      return option.id === selectedOptionId ? 'radio-button-on' : 'radio-button-off';
    }

    if (option.is_correct) {
      return 'checkmark-circle';
    }
    if (option.id === selectedOptionId && !option.is_correct) {
      return 'close-circle';
    }
    return 'radio-button-off';
  };

  const getOptionIconColor = (option: Option) => {
    if (!showResult || !selectedOptionId) {
      return option.id === selectedOptionId ? '#007AFF' : '#999';
    }

    if (option.is_correct) {
      return '#34C759';
    }
    if (option.id === selectedOptionId && !option.is_correct) {
      return '#FF3B30';
    }
    return '#999';
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.questionCounter}>
          Question {questionNumber} of {totalQuestions}
        </Text>
        <View style={styles.headerActions}>
          <TouchableOpacity onPress={onToggleBookmark} style={styles.headerButton}>
            <Ionicons
              name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
              size={24}
              color={isBookmarked ? '#FF9500' : '#666'}
            />
          </TouchableOpacity>
          <TouchableOpacity onPress={onReport} style={styles.headerButton}>
            <Ionicons name="flag-outline" size={24} color="#666" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Question */}
      <View style={styles.questionSection}>
        <View style={styles.questionTextRow}>
          <Text style={styles.questionText}>{question.text}</Text>
          <AudioButton entityType="question" entityId={question.id} />
        </View>

        {question.image_base64 && (
          <Image
            source={{ uri: question.image_base64.startsWith('data:') ? question.image_base64 : `data:image/png;base64,${question.image_base64}` }}
            style={styles.questionImage}
            resizeMode="contain"
          />
        )}
      </View>

      {/* Options */}
      <View style={styles.optionsSection}>
        {question.options
          .sort((a, b) => a.order - b.order)
          .map((option, index) => (
            <TouchableOpacity
              key={option.id}
              style={getOptionStyle(option)}
              onPress={() => onSelectOption(option.id)}
              disabled={showResult && mode !== 'practice'}
            >
              <Ionicons
                name={getOptionIcon(option)}
                size={24}
                color={getOptionIconColor(option)}
                style={styles.optionIcon}
              />
              <View style={styles.optionContent}>
                <Text style={styles.optionLabel}>
                  {String.fromCharCode(65 + index)}.
                </Text>
                <Text style={styles.optionText}>{option.text}</Text>
                {option.image_base64 && (
                  <Image
                    source={{ uri: option.image_base64.startsWith('data:') ? option.image_base64 : `data:image/png;base64,${option.image_base64}` }}
                    style={styles.optionImage}
                    resizeMode="contain"
                  />
                )}
              </View>
              <AudioButton entityType="option" entityId={option.id} size={20} />
            </TouchableOpacity>
          ))}
      </View>

      {/* Explanation */}
      {showExplanation && question.explanation_text && (
        <View style={styles.explanationSection}>
          <View style={styles.explanationHeader}>
            <Ionicons name="bulb" size={24} color="#FF9500" />
            <Text style={styles.explanationTitle}>Explanation</Text>
            <AudioButton entityType="explanation" entityId={question.id} />
          </View>
          <Text style={styles.explanationText}>{question.explanation_text}</Text>
          {question.explanation_image_base64 && (
            <Image
              source={{ uri: question.explanation_image_base64.startsWith('data:') ? question.explanation_image_base64 : `data:image/png;base64,${question.explanation_image_base64}` }}
              style={styles.explanationImage}
              resizeMode="contain"
            />
          )}
        </View>
      )}

      <View style={styles.bottomSpacer} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5EA',
  },
  questionCounter: {
    fontSize: 14,
    fontWeight: '600',
    color: '#007AFF',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  headerButton: {
    padding: 4,
  },
  questionSection: {
    backgroundColor: '#FFF',
    padding: 16,
    marginBottom: 8,
  },
  questionTextRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  questionText: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
    color: '#1C1C1E',
    lineHeight: 26,
    marginRight: 8,
  },
  questionImage: {
    width: '100%',
    height: 200,
    marginTop: 16,
    borderRadius: 8,
    backgroundColor: '#F2F2F7',
  },
  optionsSection: {
    paddingHorizontal: 16,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    padding: 16,
    marginBottom: 8,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#E5E5EA',
  },
  optionSelected: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E3F2FD',
    padding: 16,
    marginBottom: 8,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#007AFF',
  },
  optionCorrect: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    padding: 16,
    marginBottom: 8,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#34C759',
  },
  optionIncorrect: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFEBEE',
    padding: 16,
    marginBottom: 8,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#FF3B30',
  },
  optionIcon: {
    marginRight: 12,
  },
  optionContent: {
    flex: 1,
  },
  optionLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#666',
    marginBottom: 4,
  },
  optionText: {
    fontSize: 16,
    color: '#1C1C1E',
    lineHeight: 22,
  },
  optionImage: {
    width: '100%',
    height: 100,
    marginTop: 8,
    borderRadius: 8,
  },
  explanationSection: {
    backgroundColor: '#FFF9E6',
    margin: 16,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FFE082',
  },
  explanationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  explanationTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: '#FF9500',
  },
  explanationText: {
    fontSize: 15,
    color: '#1C1C1E',
    lineHeight: 22,
  },
  explanationImage: {
    width: '100%',
    height: 150,
    marginTop: 12,
    borderRadius: 8,
  },
  bottomSpacer: {
    height: 100,
  },
});
