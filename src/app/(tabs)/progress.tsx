import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  TextInput,
  Alert,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Image,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, Circle, Defs, LinearGradient as SvgLinearGradient, Stop, Line } from 'react-native-svg';

import { useAuthStore } from '../../../store/useAuthStore';
import { Colors } from '../../../theme/colors';
import { Spacing, BorderRadius } from '../../../theme/spacing';
import { Typography } from '../../../theme/typography';
import * as ProgressService from '../../../services/progress.service';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type ActiveTab = 'analytics' | 'dimensions' | 'photos' | 'reports';

const MOCK_PHOTO_PREVIEWS = [
  'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&auto=format&fit=crop&q=60', // Front athlete silhouette
  'https://images.unsplash.com/photo-1605296867304-46d5465a25f1?w=400&auto=format&fit=crop&q=60', // Back back-muscles
  'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=400&auto=format&fit=crop&q=60', // Side profile
];

export default function ProgressScreen() {
  const { session, profile } = useAuthStore();
  const userId = session?.user?.id;

  // Active tab selection
  const [activeTab, setActiveTab] = useState<ActiveTab>('analytics');
  const [isPageLoading, setIsPageLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Timeframe for graphs
  const [timeframe, setTimeframe] = useState<'1M' | '3M' | '6M'>('3M');

  // Core Data States
  const [measurements, setMeasurements] = useState<ProgressService.BodyMeasurement[]>([]);
  const [progressPhotos, setProgressPhotos] = useState<ProgressService.ProgressPhoto[]>([]);
  const [monthlyReports, setMonthlyReports] = useState<ProgressService.MonthlyProgressReport[]>([]);

  // Logger Form States (Weight, BF%, Muscle Mass, and all circumferences)
  const [isLogModalVisible, setIsLogModalVisible] = useState(false);
  const [logWeight, setLogWeight] = useState('');
  const [logBodyFat, setLogBodyFat] = useState('');
  const [logMuscleMass, setLogMuscleMass] = useState('');
  const [logChest, setLogChest] = useState('');
  const [logWaist, setLogWaist] = useState('');
  const [logHips, setLogHips] = useState('');
  const [logNeck, setLogNeck] = useState('');
  const [logShoulders, setLogShoulders] = useState('');
  const [logLeftBicep, setLogLeftBicep] = useState('');
  const [logRightBicep, setLogRightBicep] = useState('');
  const [logLeftThigh, setLogLeftThigh] = useState('');
  const [logRightThigh, setLogRightThigh] = useState('');
  const [logLeftCalf, setLogLeftCalf] = useState('');
  const [logRightCalf, setLogRightCalf] = useState('');
  const [logNotes, setLogNotes] = useState('');
  const [isSubmittingLog, setIsSubmittingLog] = useState(false);

  // Photo snapping mock modal states
  const [isPhotoModalVisible, setIsPhotoModalVisible] = useState(false);
  const [photoAngle, setPhotoAngle] = useState<ProgressService.PhotoAngle>('front');
  const [photoWeight, setPhotoWeight] = useState('');
  const [photoNotes, setPhotoNotes] = useState('');
  const [selectedMockPhotoIdx, setSelectedMockPhotoIdx] = useState(0);
  const [isSubmittingPhoto, setIsSubmittingPhoto] = useState(false);

  // Comparison Viewer States
  const [isCompareModalVisible, setIsCompareModalVisible] = useState(false);
  const [comparePhoto1, setComparePhoto1] = useState<ProgressService.ProgressPhoto | null>(null);
  const [comparePhoto2, setComparePhoto2] = useState<ProgressService.ProgressPhoto | null>(null);

  // Monthly Report Details Sheet States
  const [selectedReport, setSelectedReport] = useState<ProgressService.MonthlyProgressReport | null>(null);

  // Load measurements, photos, and monthly reports
  const loadProgressData = useCallback(async (isSilent = false) => {
    if (!userId) return;
    if (!isSilent) setIsPageLoading(true);

    try {
      // 1. Fetch time-series body measurements
      const rawMeasurements = await ProgressService.fetchMeasurements(userId);
      setMeasurements(rawMeasurements);

      // Pre-populate fields in logger if measurements exist
      if (rawMeasurements.length > 0) {
        const latest = rawMeasurements[0];
        setLogWeight(latest.weight_kg?.toString() || '');
        setLogBodyFat(latest.body_fat_percentage?.toString() || '');
        setLogMuscleMass(latest.muscle_mass_kg?.toString() || '');
        setLogChest(latest.chest_cm?.toString() || '');
        setLogWaist(latest.waist_cm?.toString() || '');
        setLogHips(latest.hips_cm?.toString() || '');
        setLogNeck(latest.neck_cm?.toString() || '');
        setLogShoulders(latest.shoulders_cm?.toString() || '');
        setLogLeftBicep(latest.left_bicep_cm?.toString() || '');
        setLogRightBicep(latest.right_bicep_cm?.toString() || '');
        setLogLeftThigh(latest.left_thigh_cm?.toString() || '');
        setLogRightThigh(latest.right_thigh_cm?.toString() || '');
        setLogLeftCalf(latest.left_calf_cm?.toString() || '');
        setLogRightCalf(latest.right_calf_cm?.toString() || '');
      }

      // 2. Fetch progress photos
      const photos = await ProgressService.fetchProgressPhotos(userId);
      setProgressPhotos(photos);

      // 3. Generate monthly reports for the past 3 months
      const today = new Date();
      const reportsList: ProgressService.MonthlyProgressReport[] = [];
      
      for (let i = 0; i < 3; i++) {
        const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
        const report = await ProgressService.generateMonthlyReport(
          userId,
          d.getFullYear(),
          d.getMonth() + 1
        );
        reportsList.push(report);
      }
      setMonthlyReports(reportsList);
    } catch (e) {
      console.error('[ProgressScreen] Error loading progress assets:', e);
    } finally {
      setIsPageLoading(false);
      setIsRefreshing(false);
    }
  }, [userId]);

  // Load on mount or user switch
  useEffect(() => {
    if (!userId) return;
    const frame = requestAnimationFrame(() => {
      loadProgressData();
    });
    return () => cancelAnimationFrame(frame);
  }, [userId, loadProgressData]);

  // Refresh handler
  const handleRefresh = () => {
    setIsRefreshing(true);
    loadProgressData(true);
  };

  // Submit new measurement log
  const handleSaveMeasurements = async () => {
    if (!userId) return;
    const w = parseFloat(logWeight);
    const bf = parseFloat(logBodyFat);
    const mm = parseFloat(logMuscleMass);

    if (isNaN(w) || w <= 0) {
      Alert.alert('Required Value', 'Please enter your body weight.');
      return;
    }

    setIsSubmittingLog(true);

    // Estimate BMI if height is in profile
    let computedBmi = undefined;
    if (profile?.height_cm && w > 0) {
      const heightM = profile.height_cm / 100.0;
      computedBmi = Number((w / (heightM * heightM)).toFixed(1));
    }

    try {
      const success = await ProgressService.logMeasurement(userId, {
        weight_kg: w,
        body_fat_percentage: isNaN(bf) ? null : bf,
        muscle_mass_kg: isNaN(mm) ? null : mm,
        chest_cm: parseFloat(logChest) || null,
        waist_cm: parseFloat(logWaist) || null,
        hips_cm: parseFloat(logHips) || null,
        neck_cm: parseFloat(logNeck) || null,
        shoulders_cm: parseFloat(logShoulders) || null,
        left_bicep_cm: parseFloat(logLeftBicep) || null,
        right_bicep_cm: parseFloat(logRightBicep) || null,
        left_thigh_cm: parseFloat(logLeftThigh) || null,
        right_thigh_cm: parseFloat(logRightThigh) || null,
        left_calf_cm: parseFloat(logLeftCalf) || null,
        right_calf_cm: parseFloat(logRightCalf) || null,
        bmi: computedBmi,
        notes: logNotes.trim() || null,
        source: 'manual',
      });

      if (success) {
        setIsLogModalVisible(false);
        setLogNotes('');
        loadProgressData(true);
        Alert.alert('Success', 'Body measurements logged successfully!');
      } else {
        Alert.alert('Logging Error', 'Could not save measurements to database.');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSubmittingLog(false);
    }
  };

  // Simulate snapping/uploading progress photo
  const handleLogProgressPhoto = async () => {
    if (!userId) return;
    const w = parseFloat(photoWeight);
    setIsSubmittingPhoto(true);

    try {
      const mockStorageUrl = MOCK_PHOTO_PREVIEWS[selectedMockPhotoIdx];

      const success = await ProgressService.logProgressPhoto({
        userId,
        storagePath: mockStorageUrl,
        angle: photoAngle,
        weightKg: isNaN(w) ? undefined : w,
        notes: photoNotes.trim() || undefined,
        isPublic: false,
      });

      if (success) {
        setIsPhotoModalVisible(false);
        setPhotoNotes('');
        setPhotoWeight('');
        loadProgressData(true);
        Alert.alert('Photo Logged', `Simulated progress photo logged successfully under "${photoAngle}" angle.`);
      } else {
        Alert.alert('Error', 'Could not save photo details.');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSubmittingPhoto(false);
    }
  };

  // Delete progress photo
  const handleDeletePhoto = async (photoId: string, storagePath: string) => {
    if (!userId) return;
    Alert.alert('Delete Photo', 'Are you sure you want to delete this progress photo?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const success = await ProgressService.deleteProgressPhoto(userId, photoId, storagePath);
          if (success) {
            loadProgressData(true);
          } else {
            Alert.alert('Error', 'Failed to delete progress photo.');
          }
        },
      },
    ]);
  };

  // Delete measurement log
  const handleDeleteMeasurement = async (id: string) => {
    if (!userId) return;
    Alert.alert('Delete Entry', 'Are you sure you want to remove this measurement log?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const success = await ProgressService.deleteMeasurement(userId, id);
          if (success) {
            loadProgressData(true);
          } else {
            Alert.alert('Error', 'Failed to delete measurement entry.');
          }
        },
      },
    ]);
  };

  // Helper to filter measurements by active timeframe
  const getFilteredMeasurements = () => {
    const limitDays = timeframe === '1M' ? 30 : timeframe === '3M' ? 90 : 180;
    const cutDate = new Date();
    cutDate.setDate(cutDate.getDate() - limitDays);

    return [...measurements]
      .filter(m => new Date(m.measured_at) >= cutDate)
      .reverse(); // ascending order for drawing chart from left to right
  };

  // Dynamic SVG Coordinates calculation based on width, height and data
  const renderSVGChart = (key: 'weight_kg' | 'body_fat_percentage') => {
    const data = getFilteredMeasurements().filter(m => m[key] !== null);
    if (data.length < 2) {
      return (
        <View style={styles.chartEmptyWrapper}>
          <Ionicons name="stats-chart" size={24} color={Colors.outline} />
          <Text style={styles.chartEmptyText}>Not enough data points logged in this range.</Text>
        </View>
      );
    }

    const values = data.map(m => m[key] as number);
    const minVal = Math.min(...values) * 0.99; // slightly lower than min for breathing room
    const maxVal = Math.max(...values) * 1.01; // slightly higher
    const range = maxVal - minVal || 1;

    const chartWidth = SCREEN_WIDTH - 2 * Spacing.containerMargin - 24;
    const chartHeight = 130;
    const paddingX = 20;
    const paddingY = 15;

    // Map point to X/Y SVG space
    const getCoords = (idx: number, val: number) => {
      const x = paddingX + (idx / (data.length - 1)) * (chartWidth - 2 * paddingX);
      const y = paddingY + (1 - (val - minVal) / range) * (chartHeight - 2 * paddingY);
      return { x, y };
    };

    const points = data.map((item, idx) => getCoords(idx, item[key] as number));

    // Bezier line builder
    let linePath = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cpX1 = p0.x + (p1.x - p0.x) / 2;
      const cpY1 = p0.y;
      const cpX2 = p0.x + (p1.x - p0.x) / 2;
      const cpY2 = p1.y;
      linePath += ` C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${p1.x} ${p1.y}`;
    }

    // Close path for area gradient fill
    const areaPath = `${linePath} L ${points[points.length - 1].x} ${chartHeight} L ${points[0].x} ${chartHeight} Z`;

    const strokeColor = key === 'weight_kg' ? Colors.primary : Colors.secondary;

    return (
      <View>
        <Svg width={chartWidth} height={chartHeight}>
          <Defs>
            <SvgLinearGradient id={`chartGrad_${key}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={strokeColor} stopOpacity="0.2" />
              <Stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
            </SvgLinearGradient>
          </Defs>

          {/* Grid lines */}
          <Line x1={paddingX} y1={paddingY} x2={chartWidth - paddingX} y2={paddingY} stroke={Colors.outlineVariant} strokeWidth="1" strokeDasharray="3,3" />
          <Line x1={paddingX} y1={chartHeight / 2} x2={chartWidth - paddingX} y2={chartHeight / 2} stroke={Colors.outlineVariant} strokeWidth="1" strokeDasharray="3,3" />
          <Line x1={paddingX} y1={chartHeight - paddingY} x2={chartWidth - paddingX} y2={chartHeight - paddingY} stroke={Colors.outlineVariant} strokeWidth="1" strokeDasharray="3,3" />

          {/* Area fill */}
          <Path d={areaPath} fill={`url(#chartGrad_${key})`} />

          {/* Curve line */}
          <Path d={linePath} fill="none" stroke={strokeColor} strokeWidth="3" />

          {/* Data Points */}
          {points.map((pt, idx) => (
            <Circle
              key={idx}
              cx={pt.x}
              cy={pt.y}
              r="4.5"
              fill={idx === points.length - 1 ? Colors.tertiary : strokeColor}
              stroke={Colors.background}
              strokeWidth="1.5"
            />
          ))}
        </Svg>

        {/* Date labels under points */}
        <View style={styles.chartDateStrip}>
          {data.map((item, idx) => {
            // Show only first, middle, and last date to avoid clutter
            const isLabel = idx === 0 || idx === data.length - 1 || (data.length > 4 && idx === Math.floor(data.length / 2));
            const formattedDate = new Date(item.measured_at).toLocaleDateString([], { month: 'short', day: 'numeric' });
            return (
              <Text
                key={idx}
                style={[
                  styles.chartDateText,
                  { width: chartWidth / data.length, textAlign: 'center' },
                  !isLabel && { opacity: 0 },
                ]}
              >
                {formattedDate}
              </Text>
            );
          })}
        </View>
      </View>
    );
  };

  // Snapped comparison view helper
  const handlePhotoSelectForCompare = (photo: ProgressService.ProgressPhoto) => {
    if (!comparePhoto1) {
      setComparePhoto1(photo);
    } else if (comparePhoto1.id === photo.id) {
      setComparePhoto1(null);
    } else if (!comparePhoto2) {
      setComparePhoto2(photo);
      setIsCompareModalVisible(true);
    } else {
      setComparePhoto1(photo);
      setComparePhoto2(null);
    }
  };

  if (isPageLoading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Loading progress analytics...</Text>
      </SafeAreaView>
    );
  }

  // Weight statistics deltas
  const latestWeight = measurements[0]?.weight_kg || null;
  const previousWeight = measurements[1]?.weight_kg || null;
  const weightDiff = latestWeight !== null && previousWeight !== null ? latestWeight - previousWeight : 0;

  const latestFat = measurements[0]?.body_fat_percentage || null;
  const previousFat = measurements[1]?.body_fat_percentage || null;
  const fatDiff = latestFat !== null && previousFat !== null ? latestFat - previousFat : 0;

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Segmented Tab Selection Bar */}
      <View style={styles.tabBarContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabScroll}>
          {[
            { id: 'analytics', label: 'Charts' },
            { id: 'dimensions', label: 'Dimensions' },
            { id: 'photos', label: 'Photos' },
            { id: 'reports', label: 'Monthly Reports' },
          ].map(tab => {
            const isActive = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[styles.tabBtn, isActive && styles.tabBtnActive]}
                onPress={() => setActiveTab(tab.id as ActiveTab)}
              >
                <Text style={[styles.tabBtnText, isActive && styles.tabBtnTextActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor={Colors.primary} />
        }
      >
        {/* ==================== TAB 1: ANALYTICS & CHARTS ==================== */}
        {activeTab === 'analytics' && (
          <View style={styles.tabPanel}>
            {/* Quick Summary Cards (Weight & Fat Deltas) */}
            <View style={styles.statsCardGrid}>
              <View style={styles.statBentoBlock}>
                <Text style={styles.bentoLabel}>Weight</Text>
                <Text style={styles.bentoValue}>{latestWeight ? `${latestWeight} kg` : 'N/A'}</Text>
                {latestWeight !== null && previousWeight !== null && (
                  <View style={styles.deltaRow}>
                    <Ionicons
                      name={weightDiff <= 0 ? 'arrow-down-circle' : 'arrow-up-circle'}
                      size={14}
                      color={weightDiff <= 0 ? Colors.secondary : Colors.error}
                    />
                    <Text style={[styles.deltaText, { color: weightDiff <= 0 ? Colors.secondary : Colors.error }]}>
                      {weightDiff > 0 ? '+' : ''}{weightDiff.toFixed(1)} kg vs prev
                    </Text>
                  </View>
                )}
              </View>

              <View style={styles.statBentoBlock}>
                <Text style={styles.bentoLabel}>Body Fat</Text>
                <Text style={styles.bentoValue}>{latestFat ? `${latestFat}%` : 'N/A'}</Text>
                {latestFat !== null && previousFat !== null && (
                  <View style={styles.deltaRow}>
                    <Ionicons
                      name={fatDiff <= 0 ? 'arrow-down-circle' : 'arrow-up-circle'}
                      size={14}
                      color={fatDiff <= 0 ? Colors.secondary : Colors.error}
                    />
                    <Text style={[styles.deltaText, { color: fatDiff <= 0 ? Colors.secondary : Colors.error }]}>
                      {fatDiff > 0 ? '+' : ''}{fatDiff.toFixed(1)}% vs prev
                    </Text>
                  </View>
                )}
              </View>

              <View style={styles.statBentoBlock}>
                <Text style={styles.bentoLabel}>BMI</Text>
                <Text style={styles.bentoValue}>{measurements[0]?.bmi || 'N/A'}</Text>
                <Text style={styles.deltaText}>{profile?.height_cm ? `${profile.height_cm} cm height` : 'Set height in profile'}</Text>
              </View>
            </View>

            {/* Timeframe Selector Pills */}
            <View style={styles.timeframeCard}>
              <Text style={styles.timeframeTitle}>Trends Timeframe</Text>
              <View style={styles.timeframePillsRow}>
                {(['1M', '3M', '6M'] as const).map(t => {
                  const isSel = timeframe === t;
                  return (
                    <TouchableOpacity
                      key={t}
                      style={[styles.timeframePill, isSel && styles.timeframePillActive]}
                      onPress={() => setTimeframe(t)}
                    >
                      <Text style={[styles.timeframeText, isSel && styles.timeframeTextActive]}>
                        {t === '1M' ? '1 Month' : t === '3M' ? '3 Months' : '6 Months'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Dynamic Charts */}
            <View style={styles.chartWrapperCard}>
              <Text style={styles.chartTitleText}>Weight History Trend</Text>
              {renderSVGChart('weight_kg')}
            </View>

            <View style={styles.chartWrapperCard}>
              <Text style={styles.chartTitleText}>Body Fat % Trend</Text>
              {renderSVGChart('body_fat_percentage')}
            </View>

            <TouchableOpacity style={styles.primaryActionButton} onPress={() => setIsLogModalVisible(true)}>
              <Ionicons name="add-circle" size={18} color={Colors.onPrimaryContainer} />
              <Text style={styles.primaryActionButtonText}>Log Weight & Body Fat</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ==================== TAB 2: BODY DIMENSIONS ==================== */}
        {activeTab === 'dimensions' && (
          <View style={styles.tabPanel}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Body Circumferences</Text>
              <TouchableOpacity onPress={() => setIsLogModalVisible(true)}>
                <Text style={styles.sectionAction}>Log Stats</Text>
              </TouchableOpacity>
            </View>

            {measurements.length > 0 ? (
              <View style={styles.dimensionsBentoGrid}>
                {(() => {
                  const m = measurements[0];
                  const prev = measurements[1] || {};

                  const getDimensionDiff = (current: number | null, previous: number | null) => {
                    if (current === null || previous === null) return null;
                    const diff = current - previous;
                    return diff === 0 ? '0' : `${diff > 0 ? '+' : ''}${diff.toFixed(1)}`;
                  };

                  const dimFields = [
                    { key: 'chest_cm', label: 'Chest', icon: 'shirt-outline' },
                    { key: 'waist_cm', label: 'Waist', icon: 'analytics-outline' },
                    { key: 'hips_cm', label: 'Hips', icon: 'body-outline' },
                    { key: 'shoulders_cm', label: 'Shoulders', icon: 'grid-outline' },
                    { key: 'neck_cm', label: 'Neck', icon: 'ellipsis-vertical-outline' },
                    { key: 'left_bicep_cm', label: 'L Bicep', icon: 'barbell-outline' },
                    { key: 'right_bicep_cm', label: 'R Bicep', icon: 'barbell-outline' },
                    { key: 'left_thigh_cm', label: 'L Thigh', icon: 'walk-outline' },
                    { key: 'right_thigh_cm', label: 'R Thigh', icon: 'walk-outline' },
                    { key: 'left_calf_cm', label: 'L Calf', icon: 'footsteps-outline' },
                    { key: 'right_calf_cm', label: 'R Calf', icon: 'footsteps-outline' },
                  ];

                  return dimFields.map(f => {
                    const val = m[f.key as keyof typeof m] as number | null;
                    const preVal = prev[f.key as keyof typeof prev] as number | null;
                    const diff = getDimensionDiff(val, preVal);

                    return (
                      <View key={f.key} style={styles.dimensionCardItem}>
                        <View style={styles.dimCardHeader}>
                          <Ionicons name={f.icon as any} size={14} color={Colors.primary} />
                          <Text style={styles.dimCardLabel}>{f.label}</Text>
                        </View>
                        <Text style={styles.dimCardValue}>
                          {val ? `${val} cm` : '--'}
                        </Text>
                        {diff && diff !== '0' && (
                          <Text style={[styles.dimCardDiffText, { color: diff.startsWith('-') ? Colors.secondary : Colors.error }]}>
                            {diff} cm
                          </Text>
                        )}
                      </View>
                    );
                  });
                })()}
              </View>
            ) : (
              <View style={styles.emptyListState}>
                <Ionicons name="body" size={32} color={Colors.outline} />
                <Text style={styles.emptyListText}>No body dimensions logged yet.</Text>
                <TouchableOpacity style={styles.emptyLogBtn} onPress={() => setIsLogModalVisible(true)}>
                  <Text style={styles.emptyLogBtnText}>Log First Measurements</Text>
                </TouchableOpacity>
              </View>
            )}

            {measurements.length > 0 && (
              <View style={styles.measurementHistoryWrapper}>
                <Text style={styles.historyTitle}>Logs History</Text>
                {measurements.map(item => (
                  <View key={item.id} style={styles.historyLogCard}>
                    <View style={styles.historyLogMeta}>
                      <Text style={styles.historyLogDate}>
                        {new Date(item.measured_at).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                      </Text>
                      <Text style={styles.historyLogSource}>source: {item.source}</Text>
                    </View>
                    <View style={styles.historyLogContent}>
                      <Text style={styles.historyLogWeightText}>
                        Weight: <Text style={{ color: Colors.primary, fontWeight: 'bold' }}>{item.weight_kg || '--'} kg</Text>
                      </Text>
                      <Text style={styles.historyLogWeightText}>
                        Body Fat: <Text style={{ color: Colors.secondary, fontWeight: 'bold' }}>{item.body_fat_percentage || '--'}%</Text>
                      </Text>
                    </View>
                    {item.notes && <Text style={styles.historyLogNotes}>Note: {item.notes}</Text>}
                    <TouchableOpacity
                      style={styles.deleteLogBtn}
                      onPress={() => handleDeleteMeasurement(item.id)}
                    >
                      <Ionicons name="trash-outline" size={14} color={Colors.error} />
                      <Text style={styles.deleteLogBtnText}>Delete Log</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* ==================== TAB 3: PROGRESS PHOTOS ==================== */}
        {activeTab === 'photos' && (
          <View style={styles.tabPanel}>
            <View style={styles.photoHeaderRow}>
              <View>
                <Text style={styles.sectionTitle}>Progress Gallery</Text>
                <Text style={styles.photoSubTitle}>Select 2 photos to compare side-by-side</Text>
              </View>
              <TouchableOpacity style={styles.addPhotoBtn} onPress={() => setIsPhotoModalVisible(true)}>
                <Ionicons name="camera" size={18} color={Colors.onPrimaryContainer} />
                <Text style={styles.addPhotoBtnText}>Snap</Text>
              </TouchableOpacity>
            </View>

            {comparePhoto1 && (
              <View style={styles.compareSelectorBanner}>
                <Ionicons name="git-compare" size={16} color={Colors.tertiary} style={{ marginRight: 6 }} />
                <Text style={styles.compareBannerText}>
                  Comparing: {comparePhoto1.angle} ({new Date(comparePhoto1.taken_at).toLocaleDateString([], { month: 'short', day: 'numeric' })})
                </Text>
                <TouchableOpacity onPress={() => setComparePhoto1(null)}>
                  <Text style={styles.cancelCompareText}>Clear</Text>
                </TouchableOpacity>
              </View>
            )}

            {progressPhotos.length > 0 ? (
              <View style={styles.photosAngleCategories}>
                {(['front', 'back', 'left_side', 'right_side'] as const).map(ang => {
                  const filteredPhotos = progressPhotos.filter(p => p.angle === ang || (ang === 'left_side' && p.angle === 'right_side'));
                  if (filteredPhotos.length === 0) return null;

                  return (
                    <View key={ang} style={styles.angleSection}>
                      <Text style={styles.angleSectionTitle}>{ang.replace('_', ' ')} profiles</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.anglePhotoScroll}>
                        {filteredPhotos.map(p => {
                          const isComparing = comparePhoto1?.id === p.id;
                          return (
                            <TouchableOpacity
                              key={p.id}
                              style={[styles.galleryItemCard, isComparing && styles.galleryItemComparing]}
                              onPress={() => handlePhotoSelectForCompare(p)}
                              activeOpacity={0.8}
                            >
                              <Image source={{ uri: p.storage_path }} style={styles.galleryImage} />
                              <View style={styles.galleryItemMeta}>
                                <Text style={styles.galleryItemDate}>
                                  {new Date(p.taken_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                                </Text>
                                <Text style={styles.galleryItemWeight}>
                                  {p.weight_kg ? `${p.weight_kg} kg` : ''}
                                </Text>
                              </View>
                              <TouchableOpacity
                                style={styles.photoTrashBtn}
                                onPress={() => handleDeletePhoto(p.id, p.storage_path)}
                              >
                                <Ionicons name="trash-outline" size={14} color="#fff" />
                              </TouchableOpacity>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    </View>
                  );
                })}
              </View>
            ) : (
              <View style={styles.emptyListState}>
                <Ionicons name="camera-outline" size={32} color={Colors.outline} />
                <Text style={styles.emptyListText}>No progress photos uploaded yet.</Text>
                <TouchableOpacity style={styles.emptyLogBtn} onPress={() => setIsPhotoModalVisible(true)}>
                  <Text style={styles.emptyLogBtnText}>Snap First Progress Photo</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* ==================== TAB 4: MONTHLY REPORTS ==================== */}
        {activeTab === 'reports' && (
          <View style={styles.tabPanel}>
            <Text style={styles.sectionTitle}>Historical Monthly Reports</Text>
            <Text style={styles.photoSubTitle}>Compare metrics summary updates month over month</Text>

            {monthlyReports.length > 0 ? (
              <View style={styles.reportsFeed}>
                {monthlyReports.map((report, idx) => {
                  const isWeightLoss = (report.weightDelta || 0) <= 0;
                  const isFatLoss = (report.fatDelta || 0) <= 0;

                  return (
                    <TouchableOpacity
                      key={idx}
                      style={styles.reportSummaryCard}
                      onPress={() => setSelectedReport(report)}
                      activeOpacity={0.8}
                    >
                      <View style={styles.reportCardHeader}>
                        <View>
                          <Text style={styles.reportMonthTitle}>{report.monthName} {report.year}</Text>
                          <Text style={styles.reportSub}>Aggregated stats</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={16} color={Colors.onSurfaceVariant} />
                      </View>

                      <View style={styles.reportShortStatsGrid}>
                        <View style={styles.reportStatBox}>
                          <Text style={styles.reportStatLabel}>Weight Delta</Text>
                          <Text style={[styles.reportStatVal, { color: isWeightLoss ? Colors.secondary : Colors.error }]}>
                            {report.weightDelta !== null ? `${report.weightDelta > 0 ? '+' : ''}${report.weightDelta} kg` : '--'}
                          </Text>
                        </View>

                        <View style={styles.reportStatBox}>
                          <Text style={styles.reportStatLabel}>Body Fat Delta</Text>
                          <Text style={[styles.reportStatVal, { color: isFatLoss ? Colors.secondary : Colors.error }]}>
                            {report.fatDelta !== null ? `${report.fatDelta > 0 ? '+' : ''}${report.fatDelta}%` : '--'}
                          </Text>
                        </View>

                        <View style={styles.reportStatBox}>
                          <Text style={styles.reportStatLabel}>Workouts</Text>
                          <Text style={[styles.reportStatVal, { color: Colors.primary }]}>
                            {report.workoutsCount} completed
                          </Text>
                        </View>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : (
              <View style={styles.emptyListState}>
                <Ionicons name="document-text-outline" size={32} color={Colors.outline} />
                <Text style={styles.emptyListText}>No monthly summaries generated yet.</Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* ==================== LOGGER MODAL (WEIGHT & MEASUREMENTS) ==================== */}
      <Modal visible={isLogModalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBg}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Log Physical Measurements</Text>
              <TouchableOpacity onPress={() => setIsLogModalVisible(false)}>
                <Ionicons name="close" size={24} color={Colors.onSurface} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled">
              {/* Weight and Fat inputs */}
              <View style={styles.rowInputs}>
                <View style={styles.splitInputCol}>
                  <Text style={styles.inputTitleLabel}>Weight (kg) *</Text>
                  <TextInput
                    style={styles.dialogTextInput}
                    value={logWeight}
                    onChangeText={setLogWeight}
                    placeholder="e.g. 78.5"
                    keyboardType="numeric"
                    placeholderTextColor={Colors.outline}
                  />
                </View>
                <View style={styles.splitInputCol}>
                  <Text style={styles.inputTitleLabel}>Body Fat (%)</Text>
                  <TextInput
                    style={styles.dialogTextInput}
                    value={logBodyFat}
                    onChangeText={setLogBodyFat}
                    placeholder="e.g. 14.5"
                    keyboardType="numeric"
                    placeholderTextColor={Colors.outline}
                  />
                </View>
                <View style={styles.splitInputCol}>
                  <Text style={styles.inputTitleLabel}>Muscle Mass (kg)</Text>
                  <TextInput
                    style={styles.dialogTextInput}
                    value={logMuscleMass}
                    onChangeText={setLogMuscleMass}
                    placeholder="e.g. 35.8"
                    keyboardType="numeric"
                    placeholderTextColor={Colors.outline}
                  />
                </View>
              </View>

              {/* Circumferences Section */}
              <Text style={styles.sectionSubTitleText}>Circumference Measurements (cm)</Text>
              <View style={styles.rowInputs}>
                <View style={styles.splitInputCol}>
                  <Text style={styles.inputTitleLabel}>Waist</Text>
                  <TextInput
                    style={styles.dialogTextInput}
                    value={logWaist}
                    onChangeText={setLogWaist}
                    placeholder="cm"
                    keyboardType="numeric"
                    placeholderTextColor={Colors.outline}
                  />
                </View>
                <View style={styles.splitInputCol}>
                  <Text style={styles.inputTitleLabel}>Chest</Text>
                  <TextInput
                    style={styles.dialogTextInput}
                    value={logChest}
                    onChangeText={setLogChest}
                    placeholder="cm"
                    keyboardType="numeric"
                    placeholderTextColor={Colors.outline}
                  />
                </View>
                <View style={styles.splitInputCol}>
                  <Text style={styles.inputTitleLabel}>Hips</Text>
                  <TextInput
                    style={styles.dialogTextInput}
                    value={logHips}
                    onChangeText={setLogHips}
                    placeholder="cm"
                    keyboardType="numeric"
                    placeholderTextColor={Colors.outline}
                  />
                </View>
              </View>

              <View style={styles.rowInputs}>
                <View style={styles.splitInputCol}>
                  <Text style={styles.inputTitleLabel}>Shoulders</Text>
                  <TextInput
                    style={styles.dialogTextInput}
                    value={logShoulders}
                    onChangeText={setLogShoulders}
                    placeholder="cm"
                    keyboardType="numeric"
                    placeholderTextColor={Colors.outline}
                  />
                </View>
                <View style={styles.splitInputCol}>
                  <Text style={styles.inputTitleLabel}>Neck</Text>
                  <TextInput
                    style={styles.dialogTextInput}
                    value={logNeck}
                    onChangeText={setLogNeck}
                    placeholder="cm"
                    keyboardType="numeric"
                    placeholderTextColor={Colors.outline}
                  />
                </View>
              </View>

              <View style={styles.rowInputs}>
                <View style={styles.splitInputCol}>
                  <Text style={styles.inputTitleLabel}>Left Bicep</Text>
                  <TextInput
                    style={styles.dialogTextInput}
                    value={logLeftBicep}
                    onChangeText={setLogLeftBicep}
                    placeholder="cm"
                    keyboardType="numeric"
                    placeholderTextColor={Colors.outline}
                  />
                </View>
                <View style={styles.splitInputCol}>
                  <Text style={styles.inputTitleLabel}>Right Bicep</Text>
                  <TextInput
                    style={styles.dialogTextInput}
                    value={logRightBicep}
                    onChangeText={setLogRightBicep}
                    placeholder="cm"
                    keyboardType="numeric"
                    placeholderTextColor={Colors.outline}
                  />
                </View>
              </View>

              <View style={styles.rowInputs}>
                <View style={styles.splitInputCol}>
                  <Text style={styles.inputTitleLabel}>Left Thigh</Text>
                  <TextInput
                    style={styles.dialogTextInput}
                    value={logLeftThigh}
                    onChangeText={setLogLeftThigh}
                    placeholder="cm"
                    keyboardType="numeric"
                    placeholderTextColor={Colors.outline}
                  />
                </View>
                <View style={styles.splitInputCol}>
                  <Text style={styles.inputTitleLabel}>Right Thigh</Text>
                  <TextInput
                    style={styles.dialogTextInput}
                    value={logRightThigh}
                    onChangeText={setLogRightThigh}
                    placeholder="cm"
                    keyboardType="numeric"
                    placeholderTextColor={Colors.outline}
                  />
                </View>
              </View>

              <View style={styles.rowInputs}>
                <View style={styles.splitInputCol}>
                  <Text style={styles.inputTitleLabel}>Left Calf</Text>
                  <TextInput
                    style={styles.dialogTextInput}
                    value={logLeftCalf}
                    onChangeText={setLogLeftCalf}
                    placeholder="cm"
                    keyboardType="numeric"
                    placeholderTextColor={Colors.outline}
                  />
                </View>
                <View style={styles.splitInputCol}>
                  <Text style={styles.inputTitleLabel}>Right Calf</Text>
                  <TextInput
                    style={styles.dialogTextInput}
                    value={logRightCalf}
                    onChangeText={setLogRightCalf}
                    placeholder="cm"
                    keyboardType="numeric"
                    placeholderTextColor={Colors.outline}
                  />
                </View>
              </View>

              <Text style={styles.inputTitleLabel}>Notes</Text>
              <TextInput
                style={styles.dialogTextInput}
                value={logNotes}
                onChangeText={setLogNotes}
                placeholder="How do you feel today? (e.g. morning weigh-in, fasted)"
                placeholderTextColor={Colors.outline}
              />

              {isSubmittingLog ? (
                <ActivityIndicator size="small" color={Colors.primary} style={{ marginTop: Spacing.md }} />
              ) : (
                <TouchableOpacity style={styles.submitLogBtn} onPress={handleSaveMeasurements}>
                  <Text style={styles.submitLogBtnText}>Save Log Entry</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ==================== PHOTO SNAP MODAL ==================== */}
      <Modal visible={isPhotoModalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBg}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Snap Progress Photo (Simulated)</Text>
              <TouchableOpacity onPress={() => setIsPhotoModalVisible(false)}>
                <Ionicons name="close" size={24} color={Colors.onSurface} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll} keyboardShouldPersistTaps="handled">
              <Text style={styles.inputTitleLabel}>Select Photo Angle</Text>
              <View style={styles.angleSelectorGrid}>
                {(['front', 'back', 'left_side', 'right_side', 'other'] as const).map(ang => (
                  <TouchableOpacity
                    key={ang}
                    style={[styles.angleBtnSelect, photoAngle === ang && styles.angleBtnSelectActive]}
                    onPress={() => setPhotoAngle(ang)}
                  >
                    <Text style={[styles.angleBtnText, photoAngle === ang && styles.angleBtnTextActive]}>
                      {ang.replace('_', ' ')}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputTitleLabel}>Pick Simulated Preview Image</Text>
              <View style={styles.previewImageSelectorGrid}>
                {MOCK_PHOTO_PREVIEWS.map((img, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={[styles.previewImgBtn, selectedMockPhotoIdx === idx && styles.previewImgBtnActive]}
                    onPress={() => setSelectedMockPhotoIdx(idx)}
                  >
                    <Image source={{ uri: img }} style={styles.previewSelectImage} />
                    {selectedMockPhotoIdx === idx && (
                      <View style={styles.previewSelectCheckmark}>
                        <Ionicons name="checkmark-circle" size={20} color={Colors.secondary} />
                      </View>
                    )}
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputTitleLabel}>Weight on this day (kg, optional)</Text>
              <TextInput
                style={styles.dialogTextInput}
                value={photoWeight}
                onChangeText={setPhotoWeight}
                placeholder="e.g. 78.4"
                keyboardType="numeric"
                placeholderTextColor={Colors.outline}
              />

              <Text style={styles.inputTitleLabel}>Coaching / Progress Notes</Text>
              <TextInput
                style={styles.dialogTextInput}
                value={photoNotes}
                onChangeText={setPhotoNotes}
                placeholder="e.g. Waist looking tighter, vascularity showing"
                placeholderTextColor={Colors.outline}
              />

              {isSubmittingPhoto ? (
                <ActivityIndicator size="small" color={Colors.primary} style={{ marginTop: Spacing.md }} />
              ) : (
                <TouchableOpacity style={styles.submitLogBtn} onPress={handleLogProgressPhoto}>
                  <Text style={styles.submitLogBtnText}>Log Simulated Progress Photo</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ==================== COMPARATIVE PHOTO VIEWER MODAL ==================== */}
      <Modal visible={isCompareModalVisible} animationType="fade" transparent>
        <SafeAreaView style={styles.fullScreenCompareBg}>
          <View style={styles.compareHeader}>
            <Text style={styles.compareTitleText}>Progress Comparison</Text>
            <TouchableOpacity
              onPress={() => {
                setIsCompareModalVisible(false);
                setComparePhoto1(null);
                setComparePhoto2(null);
              }}
            >
              <Ionicons name="close" size={26} color="#fff" />
            </TouchableOpacity>
          </View>

          {comparePhoto1 && comparePhoto2 && (
            <View style={styles.compareViewerContainer}>
              <View style={styles.compareCol}>
                <Image source={{ uri: comparePhoto1.storage_path }} style={styles.comparePhotoImg} />
                <View style={styles.comparePhotoMeta}>
                  <Text style={styles.compareDateText}>
                    {new Date(comparePhoto1.taken_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                  </Text>
                  <Text style={styles.compareWeightText}>
                    {comparePhoto1.weight_kg ? `${comparePhoto1.weight_kg} kg` : ''}
                  </Text>
                  <Text style={styles.compareAngleText}>{comparePhoto1.angle.toUpperCase()}</Text>
                </View>
              </View>

              <View style={styles.compareSeparator} />

              <View style={styles.compareCol}>
                <Image source={{ uri: comparePhoto2.storage_path }} style={styles.comparePhotoImg} />
                <View style={styles.comparePhotoMeta}>
                  <Text style={styles.compareDateText}>
                    {new Date(comparePhoto2.taken_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                  </Text>
                  <Text style={styles.compareWeightText}>
                    {comparePhoto2.weight_kg ? `${comparePhoto2.weight_kg} kg` : ''}
                  </Text>
                  <Text style={styles.compareAngleText}>{comparePhoto2.angle.toUpperCase()}</Text>
                </View>
              </View>
            </View>
          )}

          {/* Simple coaching tips for comparing */}
          <View style={styles.compareTipsContainer}>
            <Ionicons name="bulb-outline" size={16} color={Colors.tertiary} style={{ marginRight: 6 }} />
            <Text style={styles.compareTipsText}>
              Tips: Pay attention to posture, lighting alignments, and core vascularity changes between logs.
            </Text>
          </View>
        </SafeAreaView>
      </Modal>

      {/* ==================== MONTHLY REPORT DETAILS MODAL ==================== */}
      <Modal visible={selectedReport !== null} animationType="slide" transparent>
        <SafeAreaView style={styles.modalBg}>
          <View style={[styles.modalContent, { maxHeight: '80%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {selectedReport ? `${selectedReport.monthName} ${selectedReport.year} Summary Report` : 'Monthly Report'}
              </Text>
              <TouchableOpacity onPress={() => setSelectedReport(null)}>
                <Ionicons name="close" size={24} color={Colors.onSurface} />
              </TouchableOpacity>
            </View>

            {selectedReport && (
              <ScrollView style={styles.modalScroll}>
                <Text style={styles.sectionSubTitleText}>Body Stats Deltas</Text>

                <View style={styles.monthlyReportBentoGrid}>
                  {/* Weight change bento */}
                  <View style={styles.reportBentoCell}>
                    <Text style={styles.bentoCellLabel}>Weight Delta</Text>
                    <Text style={[styles.bentoCellValue, { color: (selectedReport.weightDelta || 0) <= 0 ? Colors.secondary : Colors.error }]}>
                      {selectedReport.weightDelta !== null ? `${selectedReport.weightDelta > 0 ? '+' : ''}${selectedReport.weightDelta} kg` : '--'}
                    </Text>
                    <Text style={styles.bentoCellSub}>
                      {selectedReport.startWeight ? `Start: ${selectedReport.startWeight}kg` : ''} • {selectedReport.endWeight ? `End: ${selectedReport.endWeight}kg` : ''}
                    </Text>
                  </View>

                  {/* Body Fat change bento */}
                  <View style={styles.reportBentoCell}>
                    <Text style={styles.bentoCellLabel}>Body Fat Delta</Text>
                    <Text style={[styles.bentoCellValue, { color: (selectedReport.fatDelta || 0) <= 0 ? Colors.secondary : Colors.error }]}>
                      {selectedReport.fatDelta !== null ? `${selectedReport.fatDelta > 0 ? '+' : ''}${selectedReport.fatDelta}%` : '--'}
                    </Text>
                    <Text style={styles.bentoCellSub}>
                      {selectedReport.startFat ? `Start: ${selectedReport.startFat}%` : ''} • {selectedReport.endFat ? `End: ${selectedReport.endFat}%` : ''}
                    </Text>
                  </View>

                  {/* Waist change */}
                  <View style={styles.reportBentoCell}>
                    <Text style={styles.bentoCellLabel}>Waist Change</Text>
                    <Text style={[styles.bentoCellValue, { color: (selectedReport.waistDelta || 0) <= 0 ? Colors.secondary : Colors.error }]}>
                      {selectedReport.waistDelta !== null ? `${selectedReport.waistDelta > 0 ? '+' : ''}${selectedReport.waistDelta} cm` : '--'}
                    </Text>
                  </View>

                  {/* Workouts completed */}
                  <View style={styles.reportBentoCell}>
                    <Text style={styles.bentoCellLabel}>Workouts Done</Text>
                    <Text style={[styles.bentoCellValue, { color: Colors.primary }]}>
                      {selectedReport.workoutsCount} sessions
                    </Text>
                    <Text style={styles.bentoCellSub}>Consistency score high</Text>
                  </View>
                </View>

                {/* Additional metrics */}
                <Text style={styles.sectionSubTitleText}>Circumference Changes</Text>
                <View style={styles.dimDeltaRow}>
                  <Text style={styles.dimDeltaLabel}>Chest Delta:</Text>
                  <Text style={[styles.dimDeltaValue, { color: (selectedReport.chestDelta || 0) <= 0 ? Colors.secondary : Colors.error }]}>
                    {selectedReport.chestDelta !== null ? `${selectedReport.chestDelta > 0 ? '+' : ''}${selectedReport.chestDelta} cm` : '--'}
                  </Text>
                </View>
                <View style={styles.dimDeltaRow}>
                  <Text style={styles.dimDeltaLabel}>Hips Delta:</Text>
                  <Text style={[styles.dimDeltaValue, { color: (selectedReport.hipsDelta || 0) <= 0 ? Colors.secondary : Colors.error }]}>
                    {selectedReport.hipsDelta !== null ? `${selectedReport.hipsDelta > 0 ? '+' : ''}${selectedReport.hipsDelta} cm` : '--'}
                  </Text>
                </View>

                <View style={styles.dimDeltaRow}>
                  <Text style={styles.dimDeltaLabel}>Progress Photos Taken:</Text>
                  <Text style={styles.dimDeltaValue}>{selectedReport.photosCount} photos</Text>
                </View>
              </ScrollView>
            )}
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    ...Typography.bodyMd,
    color: Colors.onSurfaceVariant,
    marginTop: Spacing.md,
  },
  tabBarContainer: {
    backgroundColor: Colors.surfaceContainerLow,
    borderBottomWidth: 1,
    borderBottomColor: Colors.outlineVariant,
    paddingVertical: Spacing.sm,
  },
  tabScroll: {
    paddingHorizontal: Spacing.containerMargin,
    gap: Spacing.sm,
  },
  tabBtn: {
    paddingVertical: 8,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: 'transparent',
    marginRight: 6,
  },
  tabBtnActive: {
    backgroundColor: Colors.glassBackground,
    borderColor: Colors.primary,
  },
  tabBtnText: {
    ...Typography.labelMd,
    fontSize: 13,
    color: Colors.onSurfaceVariant,
  },
  tabBtnTextActive: {
    color: Colors.primary,
  },
  scrollContainer: {
    paddingHorizontal: Spacing.containerMargin,
    paddingTop: Spacing.md,
    paddingBottom: 100,
  },
  tabPanel: {
    gap: Spacing.md,
  },
  statsCardGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  statBentoBlock: {
    flex: 1,
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
  },
  bentoLabel: {
    ...Typography.labelMd,
    fontSize: 10,
    color: Colors.onSurfaceVariant,
    textTransform: 'uppercase',
  },
  bentoValue: {
    ...Typography.displayLg,
    fontSize: 22,
    lineHeight: 28,
    color: Colors.onSurface,
    marginTop: 4,
  },
  deltaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    gap: 3,
  },
  deltaText: {
    ...Typography.bodyMd,
    fontSize: 10,
    color: Colors.onSurfaceVariant,
  },
  timeframeCard: {
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  timeframeTitle: {
    ...Typography.bodyMd,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.onSurface,
  },
  timeframePillsRow: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceContainerLow,
    borderRadius: BorderRadius.full,
    padding: 2,
  },
  timeframePill: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: BorderRadius.full,
  },
  timeframePillActive: {
    backgroundColor: Colors.primaryContainer,
  },
  timeframeText: {
    ...Typography.labelMd,
    fontSize: 10,
    color: Colors.onSurfaceVariant,
  },
  timeframeTextActive: {
    color: Colors.onPrimaryContainer,
  },
  chartWrapperCard: {
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
  },
  chartTitleText: {
    ...Typography.headlineMd,
    fontSize: 14,
    color: Colors.onSurface,
    marginBottom: Spacing.md,
  },
  chartEmptyWrapper: {
    height: 130,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  chartEmptyText: {
    ...Typography.bodyMd,
    fontSize: 12,
    color: Colors.onSurfaceVariant,
  },
  chartDateStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  chartDateText: {
    ...Typography.labelMd,
    fontSize: 9,
    color: Colors.onSurfaceVariant,
    opacity: 0.6,
  },
  primaryActionButton: {
    backgroundColor: Colors.primaryContainer,
    borderRadius: BorderRadius.md,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: Spacing.sm,
  },
  primaryActionButtonText: {
    ...Typography.labelMd,
    fontSize: 14,
    color: Colors.onPrimaryContainer,
    fontWeight: '700',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    ...Typography.headlineMd,
    fontSize: 18,
    color: Colors.onSurface,
  },
  sectionAction: {
    ...Typography.labelMd,
    fontSize: 12,
    color: Colors.primary,
  },
  dimensionsBentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  dimensionCardItem: {
    width: (SCREEN_WIDTH - 2 * Spacing.containerMargin - Spacing.sm) / 2,
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
  },
  dimCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  dimCardLabel: {
    ...Typography.labelMd,
    fontSize: 10,
    color: Colors.onSurfaceVariant,
    textTransform: 'uppercase',
  },
  dimCardValue: {
    ...Typography.statsNum,
    fontSize: 18,
    color: Colors.onSurface,
  },
  dimCardDiffText: {
    ...Typography.bodyMd,
    fontSize: 10,
    marginTop: 2,
  },
  emptyListState: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    gap: Spacing.sm,
  },
  emptyListText: {
    ...Typography.bodyMd,
    color: Colors.onSurfaceVariant,
  },
  emptyLogBtn: {
    borderWidth: 1,
    borderColor: Colors.primary,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: BorderRadius.md,
  },
  emptyLogBtnText: {
    ...Typography.labelMd,
    fontSize: 11,
    color: Colors.primary,
  },
  measurementHistoryWrapper: {
    marginTop: Spacing.md,
    gap: Spacing.sm,
  },
  historyTitle: {
    ...Typography.headlineMd,
    fontSize: 14,
    color: Colors.onSurface,
    marginBottom: 4,
  },
  historyLogCard: {
    backgroundColor: Colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    gap: 6,
  },
  historyLogMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  historyLogDate: {
    ...Typography.labelMd,
    fontSize: 12,
    color: Colors.onSurface,
  },
  historyLogSource: {
    ...Typography.bodyMd,
    fontSize: 10,
    color: Colors.onSurfaceVariant,
  },
  historyLogContent: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  historyLogWeightText: {
    ...Typography.bodyMd,
    fontSize: 13,
    color: Colors.onSurfaceVariant,
  },
  historyLogNotes: {
    ...Typography.bodyMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
    fontStyle: 'italic',
  },
  deleteLogBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: 4,
    marginTop: 4,
  },
  deleteLogBtnText: {
    ...Typography.labelMd,
    fontSize: 11,
    color: Colors.error,
  },
  photoHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  photoSubTitle: {
    ...Typography.bodyMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
    marginTop: 2,
  },
  addPhotoBtn: {
    backgroundColor: Colors.primaryContainer,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: BorderRadius.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addPhotoBtnText: {
    ...Typography.labelMd,
    fontSize: 11,
    color: Colors.onPrimaryContainer,
  },
  compareSelectorBanner: {
    backgroundColor: 'rgba(255, 185, 95, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 185, 95, 0.3)',
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
  },
  compareBannerText: {
    ...Typography.bodyMd,
    fontSize: 11,
    color: Colors.onSurface,
    flex: 1,
  },
  cancelCompareText: {
    ...Typography.labelMd,
    fontSize: 11,
    color: Colors.tertiary,
  },
  photosAngleCategories: {
    gap: Spacing.md,
  },
  angleSection: {
    gap: Spacing.sm,
  },
  angleSectionTitle: {
    ...Typography.headlineMd,
    fontSize: 14,
    color: Colors.onSurface,
    textTransform: 'uppercase',
  },
  anglePhotoScroll: {
    gap: Spacing.sm,
  },
  galleryItemCard: {
    width: 110,
    height: 160,
    backgroundColor: Colors.surfaceContainerHigh,
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
    position: 'relative',
  },
  galleryItemComparing: {
    borderColor: Colors.tertiary,
  },
  galleryImage: {
    width: '100%',
    height: 120,
    resizeMode: 'cover',
  },
  galleryItemMeta: {
    padding: 4,
    justifyContent: 'space-between',
    flexDirection: 'row',
  },
  galleryItemDate: {
    ...Typography.labelMd,
    fontSize: 9,
    color: Colors.onSurface,
  },
  galleryItemWeight: {
    ...Typography.bodyMd,
    fontSize: 9,
    color: Colors.onSurfaceVariant,
  },
  photoTrashBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reportsFeed: {
    gap: Spacing.sm,
  },
  reportSummaryCard: {
    backgroundColor: Colors.glassBackground,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl,
    padding: Spacing.md,
  },
  reportCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reportMonthTitle: {
    ...Typography.headlineLgMobile,
    fontSize: 16,
    color: Colors.onSurface,
  },
  reportSub: {
    ...Typography.bodyMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
    marginTop: 2,
  },
  reportShortStatsGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.outlineVariant,
    paddingTop: Spacing.md,
  },
  reportStatBox: {
    flex: 1,
    alignItems: 'center',
  },
  reportStatLabel: {
    ...Typography.labelMd,
    fontSize: 9,
    color: Colors.onSurfaceVariant,
    textTransform: 'uppercase',
  },
  reportStatVal: {
    ...Typography.statsNum,
    fontSize: 14,
    marginTop: 4,
  },
  modalBg: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    maxHeight: '90%',
    paddingBottom: Spacing.xl,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.outlineVariant,
  },
  modalTitle: {
    ...Typography.headlineMd,
    fontSize: 16,
    color: Colors.onSurface,
  },
  modalScroll: {
    padding: Spacing.md,
  },
  rowInputs: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  splitInputCol: {
    flex: 1,
  },
  inputTitleLabel: {
    ...Typography.labelMd,
    fontSize: 12,
    color: Colors.onSurfaceVariant,
    marginBottom: 6,
  },
  dialogTextInput: {
    backgroundColor: Colors.surfaceContainerHigh,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    color: Colors.onSurface,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: Spacing.md,
  },
  sectionSubTitleText: {
    ...Typography.headlineMd,
    fontSize: 13,
    color: Colors.onSurface,
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.outlineVariant,
    paddingBottom: 4,
  },
  submitLogBtn: {
    backgroundColor: Colors.primaryContainer,
    borderRadius: BorderRadius.md,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  submitLogBtnText: {
    ...Typography.labelMd,
    fontSize: 14,
    color: Colors.onPrimaryContainer,
    fontWeight: '700',
  },
  angleSelectorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginBottom: Spacing.md,
  },
  angleBtnSelect: {
    backgroundColor: Colors.surfaceContainerHigh,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
  },
  angleBtnSelectActive: {
    backgroundColor: Colors.primaryContainer,
    borderColor: Colors.primary,
  },
  angleBtnText: {
    ...Typography.labelMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
  },
  angleBtnTextActive: {
    color: Colors.onPrimaryContainer,
    fontWeight: '700',
  },
  previewImageSelectorGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  previewImgBtn: {
    width: 70,
    height: 70,
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'transparent',
    position: 'relative',
  },
  previewImgBtnActive: {
    borderColor: Colors.secondary,
  },
  previewSelectImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  previewSelectCheckmark: {
    position: 'absolute',
    bottom: 2,
    right: 2,
  },
  fullScreenCompareBg: {
    flex: 1,
    backgroundColor: '#000',
  },
  compareHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#222',
  },
  compareTitleText: {
    ...Typography.headlineMd,
    fontSize: 16,
    color: '#fff',
  },
  compareViewerContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compareCol: {
    flex: 1,
    alignItems: 'center',
  },
  comparePhotoImg: {
    width: '90%',
    height: '70%',
    resizeMode: 'contain',
    borderRadius: BorderRadius.md,
  },
  comparePhotoMeta: {
    marginTop: Spacing.md,
    alignItems: 'center',
    gap: 4,
  },
  compareDateText: {
    ...Typography.labelMd,
    fontSize: 12,
    color: '#fff',
  },
  compareWeightText: {
    ...Typography.bodyMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
  },
  compareAngleText: {
    ...Typography.labelMd,
    fontSize: 10,
    color: Colors.tertiary,
    fontWeight: 'bold',
  },
  compareSeparator: {
    width: 1,
    height: '75%',
    backgroundColor: '#333',
  },
  compareTipsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 185, 95, 0.05)',
    padding: Spacing.md,
    margin: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  compareTipsText: {
    ...Typography.bodyMd,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
    flex: 1,
  },
  monthlyReportBentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  reportBentoCell: {
    width: (SCREEN_WIDTH - 2 * Spacing.containerMargin - Spacing.md) / 2,
    backgroundColor: Colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    gap: 4,
  },
  bentoCellLabel: {
    ...Typography.labelMd,
    fontSize: 9,
    color: Colors.onSurfaceVariant,
    textTransform: 'uppercase',
  },
  bentoCellValue: {
    ...Typography.statsNum,
    fontSize: 18,
  },
  bentoCellSub: {
    ...Typography.bodyMd,
    fontSize: 9,
    color: Colors.onSurfaceVariant,
  },
  dimDeltaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.outlineVariant,
  },
  dimDeltaLabel: {
    ...Typography.bodyMd,
    fontSize: 13,
    color: Colors.onSurface,
  },
  dimDeltaValue: {
    ...Typography.labelMd,
    fontSize: 13,
  },
});
