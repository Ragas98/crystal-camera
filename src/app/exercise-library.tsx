/**
 * exercise-library.tsx
 * ──────────────────────────────────────────────────────────────────────────
 * Exercise Library screen with:
 *   • Debounced fuzzy search (via Supabase RPC / ILIKE fallback)
 *   • Dual-filter bar: Muscle Group + Equipment chips
 *   • Paginated exercise list with load-more
 *   • Inline detail bottom sheet (instructions, tips, video demo panel,
 *     muscle targets, difficulty, personal record badge, favorites toggle)
 *   • Skeleton loaders
 */

import React, {
  useState, useEffect, useCallback, useRef, useMemo,
} from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  TextInput,
  Modal,
  Dimensions,
  ActivityIndicator,
  Animated,
  FlatList,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '../../theme/colors';
import { Spacing, BorderRadius } from '../../theme/spacing';
import { Typography } from '../../theme/typography';
import {
  fetchCategories,
  fetchExercises,
  searchExercises,
  fetchExerciseById,
  fetchFavoriteIds,
  toggleFavorite,
  fetchPersonalRecord,
  type Exercise,
  type ExerciseCategory,
  type PersonalRecord,
  type ExerciseFilters,
} from '../../services/exercise.service';

const { height, width } = Dimensions.get('window');

// ─── Constants ─────────────────────────────────────────────────────────────────

const EQUIPMENT_OPTIONS = [
  { label: 'All', value: '' },
  { label: 'Barbell', value: 'barbell' },
  { label: 'Dumbbell', value: 'dumbbell' },
  { label: 'Cable', value: 'cable' },
  { label: 'Machine', value: 'machine' },
  { label: 'Kettlebell', value: 'kettlebell' },
  { label: 'Bodyweight', value: 'bodyweight' },
  { label: 'Pull-up Bar', value: 'pull_up_bar' },
  { label: 'Bands', value: 'resistance_band' },
];

const DIFFICULTY_COLOR: Record<string, string> = {
  beginner: '#10b981',
  intermediate: '#f59e0b',
  advanced: '#ef4444',
  elite: '#7C3AED',
};

const MUSCLE_PRETTY: Record<string, string> = {
  chest: 'Chest', upper_back: 'Upper Back', lower_back: 'Lower Back',
  lats: 'Lats', shoulders: 'Shoulders', front_deltoids: 'Front Delts',
  rear_deltoids: 'Rear Delts', biceps: 'Biceps', triceps: 'Triceps',
  forearms: 'Forearms', core: 'Core', obliques: 'Obliques',
  glutes: 'Glutes', hip_flexors: 'Hip Flexors', quadriceps: 'Quads',
  hamstrings: 'Hamstrings', calves: 'Calves', full_body: 'Full Body',
  cardio: 'Cardio', neck: 'Neck',
};

const EQUIPMENT_PRETTY: Record<string, string> = {
  barbell: 'Barbell', dumbbell: 'Dumbbell', machine: 'Machine',
  cable: 'Cable', kettlebell: 'Kettlebell', resistance_band: 'Resistance Band',
  pull_up_bar: 'Pull-up Bar', bench: 'Bench', rings: 'Rings',
  trx: 'TRX', bodyweight: 'Bodyweight', other: 'Other',
};

// ─── Skeleton ───────────────────────────────────────────────────────────────────

function SkeletonCard() {
  const [anim] = useState(() => new Animated.Value(0.3));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration: 850, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0.3, duration: 850, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [anim]);

  return (
    <Animated.View style={[styles.skeletonCard, { opacity: anim }]}>
      <View style={styles.skeletonTitle} />
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
        <View style={styles.skeletonBadge} />
        <View style={[styles.skeletonBadge, { width: 70 }]} />
        <View style={[styles.skeletonBadge, { width: 60 }]} />
      </View>
    </Animated.View>
  );
}

// ─── Equipment Pill ─────────────────────────────────────────────────────────────

function EquipmentPill({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity style={[styles.pill, active && styles.pillActive]} onPress={onPress} activeOpacity={0.75}>
      <Text style={[styles.pillText, active && styles.pillTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

// ─── Category Chip ──────────────────────────────────────────────────────────────

function CategoryChip({
  cat, active, onPress,
}: { cat: ExerciseCategory; active: boolean; onPress: () => void }) {
  const color = cat.color_hex ?? Colors.primary;
  return (
    <TouchableOpacity
      style={[
        styles.categoryChip,
        active && { backgroundColor: color + '22', borderColor: color + '66' },
      ]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      {cat.icon_name ? (
        <Ionicons name={cat.icon_name as any} size={14} color={active ? color : Colors.onSurfaceVariant} />
      ) : null}
      <Text style={[styles.categoryChipText, active && { color }]}>{cat.name}</Text>
    </TouchableOpacity>
  );
}

// ─── Exercise Card ──────────────────────────────────────────────────────────────

function ExerciseCard({
  exercise,
  isFavorited,
  onPress,
}: {
  exercise: Exercise;
  isFavorited: boolean;
  onPress: () => void;
}) {
  const color = exercise.category.color_hex ?? Colors.primary;
  const diffColor = DIFFICULTY_COLOR[exercise.difficulty] ?? Colors.primary;

  return (
    <TouchableOpacity style={styles.exerciseCard} onPress={onPress} activeOpacity={0.8}>
      {/* Left accent bar */}
      <View style={[styles.cardAccent, { backgroundColor: color }]} />

      <View style={styles.cardBody}>
        <View style={styles.cardTitleRow}>
          <Text style={styles.exerciseName} numberOfLines={1}>{exercise.name}</Text>
          <View style={styles.cardActions}>
            {isFavorited && (
              <Ionicons name="bookmark" size={14} color={Colors.primary} style={{ marginRight: 4 }} />
            )}
            {exercise.is_compound && (
              <View style={styles.compoundBadge}>
                <Text style={styles.compoundBadgeText}>Compound</Text>
              </View>
            )}
            <Ionicons name="chevron-forward" size={16} color={Colors.outlineVariant} />
          </View>
        </View>

        <View style={styles.badgesRow}>
          {/* Category */}
          <View style={[styles.badge, { backgroundColor: color + '18' }]}>
            <Text style={[styles.badgeText, { color }]}>
              {exercise.category.name}
            </Text>
          </View>
          {/* Primary muscle */}
          <View style={styles.badge}>
            <Ionicons name="body-outline" size={9} color={Colors.onSurfaceVariant} />
            <Text style={styles.badgeText}>
              {MUSCLE_PRETTY[exercise.primary_muscle] ?? exercise.primary_muscle}
            </Text>
          </View>
          {/* Difficulty */}
          <View style={[styles.badge, { backgroundColor: diffColor + '18' }]}>
            <Text style={[styles.badgeText, { color: diffColor }]}>
              {exercise.difficulty.charAt(0).toUpperCase() + exercise.difficulty.slice(1)}
            </Text>
          </View>
        </View>

        {/* Equipment row */}
        <View style={styles.equipmentRow}>
          <Ionicons name="construct-outline" size={11} color={Colors.outlineVariant} />
          <Text style={styles.equipmentText} numberOfLines={1}>
            {exercise.equipment.map(e => EQUIPMENT_PRETTY[e] ?? e).join(' · ')}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

// ─── Detail Bottom Sheet ────────────────────────────────────────────────────────

function ExerciseDetailSheet({
  exerciseId,
  visible,
  onClose,
  favoriteIds,
  onFavoriteToggled,
}: {
  exerciseId: string | null;
  visible: boolean;
  onClose: () => void;
  favoriteIds: Set<string>;
  onFavoriteToggled: (id: string, nowFav: boolean) => void;
}) {
  const [exercise, setExercise] = useState<Exercise | null>(null);
  const [pr, setPr] = useState<PersonalRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [favoriting, setFavoriting] = useState(false);
  const [activeTab, setActiveTab] = useState<'instructions' | 'tips' | 'muscles'>('instructions');

  const isFav = exercise ? favoriteIds.has(exercise.id) : false;

  useEffect(() => {
    if (!visible || !exerciseId) {
      setTimeout(() => {
        setExercise(null);
        setPr(null);
        setActiveTab('instructions');
      }, 0);
      return;
    }
    setTimeout(() => {
      setLoading(true);
    }, 0);
    Promise.all([
      fetchExerciseById(exerciseId),
      fetchPersonalRecord(exerciseId),
    ]).then(([ex, record]) => {
      setExercise(ex);
      setPr(record);
      setLoading(false);
    });
  }, [visible, exerciseId]);

  const handleFavorite = async () => {
    if (!exercise || favoriting) return;
    setFavoriting(true);
    const ok = await toggleFavorite(exercise.id, isFav);
    if (ok) onFavoriteToggled(exercise.id, !isFav);
    setFavoriting(false);
  };

  const color = exercise?.category.color_hex ?? Colors.primary;
  const diffColor = DIFFICULTY_COLOR[exercise?.difficulty ?? 'intermediate'];

  return (
    <Modal
      animationType="slide"
      transparent
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={detailStyles.overlay}>
        <View style={detailStyles.sheet}>
          {/* Handle */}
          <View style={detailStyles.handle} />

          {loading || !exercise ? (
            <View style={detailStyles.loadingCenter}>
              <ActivityIndicator color={Colors.primary} size="large" />
              <Text style={detailStyles.loadingText}>Loading exercise…</Text>
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>

              {/* ── Header ─────────────────────────────────────────────────── */}
              <View style={detailStyles.header}>
                <View style={detailStyles.headerLeft}>
                  <View style={[detailStyles.categoryDot, { backgroundColor: color }]} />
                  <View>
                    <Text style={detailStyles.exerciseName}>{exercise.name}</Text>
                    <Text style={detailStyles.categoryLabel}>{exercise.category.name}</Text>
                  </View>
                </View>
                <View style={detailStyles.headerActions}>
                  <TouchableOpacity
                    style={[detailStyles.actionBtn, isFav && detailStyles.actionBtnActive]}
                    onPress={handleFavorite}
                    disabled={favoriting}
                  >
                    <Ionicons
                      name={isFav ? 'bookmark' : 'bookmark-outline'}
                      size={18}
                      color={isFav ? Colors.primary : Colors.onSurfaceVariant}
                    />
                  </TouchableOpacity>
                  <TouchableOpacity style={detailStyles.actionBtn} onPress={onClose}>
                    <Ionicons name="close" size={20} color={Colors.onSurface} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* ── Video Demo Panel ────────────────────────────────────────── */}
              <View style={[detailStyles.videoPanel, { borderColor: color + '40' }]}>
                {exercise.animation_url ? (
                  // In a real app: <Image source={{ uri: exercise.animation_url }} ... />
                  <View style={detailStyles.videoPlaceholder}>
                    <Ionicons name="play-circle" size={52} color={color} />
                    <Text style={[detailStyles.videoLabel, { color }]}>Exercise Demo</Text>
                  </View>
                ) : (
                  <View style={detailStyles.videoPlaceholder}>
                    <Ionicons name="barbell-outline" size={52} color={color} style={{ opacity: 0.25 }} />
                    <View style={[detailStyles.videoBadge, { backgroundColor: color + '25', borderColor: color + '50' }]}>
                      <Ionicons name={exercise.category.icon_name as any ?? 'fitness-outline'} size={13} color={color} />
                      <Text style={[detailStyles.videoBadgeText, { color }]}>
                        {exercise.category.name}
                      </Text>
                    </View>
                    {/* Video count badge if videos exist */}
                    {(exercise.videos?.length ?? 0) > 0 && (
                      <View style={detailStyles.videoCountBadge}>
                        <Ionicons name="videocam" size={11} color={Colors.onSurface} />
                        <Text style={detailStyles.videoCountText}>
                          {exercise.videos!.length} video{exercise.videos!.length > 1 ? 's' : ''}
                        </Text>
                      </View>
                    )}
                  </View>
                )}
              </View>

              {/* ── Meta Bento Grid ─────────────────────────────────────────── */}
              <View style={detailStyles.metaGrid}>
                <View style={detailStyles.metaCell}>
                  <Text style={detailStyles.metaLabel}>Difficulty</Text>
                  <Text style={[detailStyles.metaValue, { color: diffColor }]}>
                    {exercise.difficulty.charAt(0).toUpperCase() + exercise.difficulty.slice(1)}
                  </Text>
                </View>
                <View style={detailStyles.metaDivider} />
                <View style={detailStyles.metaCell}>
                  <Text style={detailStyles.metaLabel}>Type</Text>
                  <Text style={detailStyles.metaValue}>
                    {exercise.is_compound ? 'Compound' : 'Isolation'}
                  </Text>
                </View>
                <View style={detailStyles.metaDivider} />
                <View style={detailStyles.metaCell}>
                  <Text style={detailStyles.metaLabel}>Tracks</Text>
                  <Text style={detailStyles.metaValue}>
                    {[
                      exercise.tracks_weight && 'Weight',
                      exercise.tracks_reps && 'Reps',
                      exercise.tracks_duration_secs && 'Time',
                    ].filter(Boolean).join(' · ')}
                  </Text>
                </View>
              </View>

              {/* ── PR Badge (if exists) ──────────────────────────────────────*/}
              {pr && (
                <View style={detailStyles.prBadge}>
                  <LinearGradient
                    colors={['#f59e0b22', '#d9770622']}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                    style={detailStyles.prGradient}
                  >
                    <View style={detailStyles.prTrophy}>
                      <Ionicons name="trophy" size={16} color={Colors.tertiary} />
                    </View>
                    <View>
                      <Text style={detailStyles.prLabel}>Your Personal Record</Text>
                      <Text style={detailStyles.prValue}>
                        {pr.best_weight_kg}kg × {pr.best_reps} reps
                        {pr.estimated_1rm_kg ? `  ·  1RM ≈ ${pr.estimated_1rm_kg.toFixed(1)}kg` : ''}
                      </Text>
                    </View>
                  </LinearGradient>
                </View>
              )}

              {/* ── Description ──────────────────────────────────────────────*/}
              {exercise.description ? (
                <Text style={detailStyles.description}>{exercise.description}</Text>
              ) : null}

              {/* ── Equipment Tags ────────────────────────────────────────────*/}
              <View style={detailStyles.equipmentWrap}>
                {exercise.equipment.map(eq => (
                  <View key={eq} style={detailStyles.equipmentTag}>
                    <Ionicons name="construct-outline" size={12} color={Colors.onSurfaceVariant} />
                    <Text style={detailStyles.equipmentTagText}>{EQUIPMENT_PRETTY[eq] ?? eq}</Text>
                  </View>
                ))}
              </View>

              {/* ── Tab Bar ──────────────────────────────────────────────────*/}
              <View style={detailStyles.tabBar}>
                {(['instructions', 'tips', 'muscles'] as const).map(tab => (
                  <TouchableOpacity
                    key={tab}
                    style={[detailStyles.tab, activeTab === tab && detailStyles.tabActive]}
                    onPress={() => setActiveTab(tab)}
                  >
                    <Text style={[detailStyles.tabText, activeTab === tab && detailStyles.tabTextActive]}>
                      {tab.charAt(0).toUpperCase() + tab.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* ── Tab Content ───────────────────────────────────────────────*/}
              {activeTab === 'instructions' && (
                <View style={detailStyles.stepsContainer}>
                  {exercise.instructions.length === 0 ? (
                    <Text style={detailStyles.emptyTabText}>No instructions available.</Text>
                  ) : (
                    exercise.instructions.map((step, i) => (
                      <View key={i} style={detailStyles.stepRow}>
                        <LinearGradient
                          colors={[color + 'cc', color + '66']}
                          style={detailStyles.stepBubble}
                        >
                          <Text style={detailStyles.stepNum}>{i + 1}</Text>
                        </LinearGradient>
                        <Text style={detailStyles.stepText}>{step}</Text>
                      </View>
                    ))
                  )}
                </View>
              )}

              {activeTab === 'tips' && (
                <View style={detailStyles.stepsContainer}>
                  {exercise.tips.length === 0 ? (
                    <Text style={detailStyles.emptyTabText}>No coaching tips available.</Text>
                  ) : (
                    exercise.tips.map((tip, i) => (
                      <View key={i} style={detailStyles.tipRow}>
                        <Ionicons name="checkmark-circle" size={16} color={Colors.secondary} style={{ flexShrink: 0 }} />
                        <Text style={detailStyles.tipText}>{tip}</Text>
                      </View>
                    ))
                  )}
                </View>
              )}

              {activeTab === 'muscles' && (
                <View style={detailStyles.stepsContainer}>
                  {/* Primary */}
                  <View style={detailStyles.muscleSection}>
                    <Text style={detailStyles.muscleSectionLabel}>Primary Muscle</Text>
                    <View style={[detailStyles.musclePill, { backgroundColor: color + '22', borderColor: color + '55' }]}>
                      <View style={[detailStyles.muscleIndicator, { backgroundColor: color }]} />
                      <Text style={[detailStyles.musclePillText, { color }]}>
                        {MUSCLE_PRETTY[exercise.primary_muscle] ?? exercise.primary_muscle}
                      </Text>
                    </View>
                  </View>
                  {/* Secondary */}
                  {exercise.secondary_muscles.length > 0 && (
                    <View style={detailStyles.muscleSection}>
                      <Text style={detailStyles.muscleSectionLabel}>Secondary Muscles</Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                        {exercise.secondary_muscles.map(m => (
                          <View key={m} style={detailStyles.musclePillSecondary}>
                            <Text style={detailStyles.musclePillSecondaryText}>
                              {MUSCLE_PRETTY[m] ?? m}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}
                  {/* Unilateral flag */}
                  {exercise.is_unilateral && (
                    <View style={detailStyles.uniRow}>
                      <Ionicons name="git-compare-outline" size={14} color={Colors.tertiary} />
                      <Text style={detailStyles.uniText}>Unilateral — train each side independently</Text>
                    </View>
                  )}
                </View>
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

// ─── Main Screen ────────────────────────────────────────────────────────────────

export default function ExerciseLibraryScreen() {
  const router = useRouter();

  // ── State ──────────────────────────────────────────────────────────────────
  const [searchText, setSearchText] = useState('');
  const [selectedCategorySlug, setSelectedCategorySlug] = useState('');
  const [selectedEquipment, setSelectedEquipment] = useState('');
  const [showEquipmentBar, setShowEquipmentBar] = useState(false);

  const [categories, setCategories] = useState<ExerciseCategory[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [detailExerciseId, setDetailExerciseId] = useState<string | null>(null);
  const [detailVisible, setDetailVisible] = useState(false);

  const searchDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Initial data load ──────────────────────────────────────────────────────

  useEffect(() => {
    Promise.all([
      fetchCategories(),
      fetchFavoriteIds(),
    ]).then(([cats, favIds]) => {
      setCategories(cats);
      setFavoriteIds(favIds);
    });
  }, []);

  // ── Fetch exercises when filters change ───────────────────────────────────

  const loadExercises = useCallback(async (resetPage = true) => {
    const currentPage = resetPage ? 0 : page;
    if (!resetPage) setLoadingMore(true);
    else setLoading(true);

    const filters: ExerciseFilters = {
      categorySlug: selectedCategorySlug || undefined,
      equipment: selectedEquipment || undefined,
    };

    const result = await fetchExercises(filters, currentPage);

    if (resetPage) {
      setExercises(result.data);
      setPage(0);
    } else {
      setExercises(prev => [...prev, ...result.data]);
      setPage(currentPage);
    }
    setTotalCount(result.count);
    setHasMore(result.hasMore);
    setLoading(false);
    setLoadingMore(false);
  }, [page, selectedCategorySlug, selectedEquipment]);

  useEffect(() => {
    if (!searchText) {
      setTimeout(() => loadExercises(true), 0);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategorySlug, selectedEquipment]);

  useEffect(() => {
    if (searchDebounce.current) clearTimeout(searchDebounce.current);

    if (!searchText.trim()) {
      setTimeout(() => setIsSearching(false), 0);
      setTimeout(() => loadExercises(true), 0);
      return;
    }

    setTimeout(() => {
      setIsSearching(true);
      setLoading(true);
    }, 0);
    searchDebounce.current = setTimeout(async () => {
      const filters: ExerciseFilters = {
        muscleGroup: undefined,
        equipment: selectedEquipment || undefined,
      };
      const results = await searchExercises(searchText, filters, 30);
      setExercises(results);
      setTotalCount(results.length);
      setHasMore(false);
      setLoading(false);
      setIsSearching(false);
    }, 350);

    return () => { if (searchDebounce.current) clearTimeout(searchDebounce.current); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText, selectedEquipment]);

  // ── Load more ──────────────────────────────────────────────────────────────

  const handleLoadMore = useCallback(() => {
    if (loadingMore || !hasMore || isSearching) return;
    setPage(prev => {
      const next = prev + 1;
      setLoadingMore(true);
      const filters: ExerciseFilters = {
        categorySlug: selectedCategorySlug || undefined,
        equipment: selectedEquipment || undefined,
      };
      fetchExercises(filters, next).then(result => {
        setExercises(prev2 => [...prev2, ...result.data]);
        setHasMore(result.hasMore);
        setLoadingMore(false);
      });
      return next;
    });
  }, [loadingMore, hasMore, isSearching, selectedCategorySlug, selectedEquipment]);

  // ── Favorites ──────────────────────────────────────────────────────────────

  const handleFavoriteToggled = useCallback((id: string, nowFav: boolean) => {
    setFavoriteIds(prev => {
      const next = new Set(prev);
      if (nowFav) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  // ── Detail sheet ───────────────────────────────────────────────────────────

  const openDetail = (id: string) => {
    setDetailExerciseId(id);
    setDetailVisible(true);
  };

  // ── All-category option ────────────────────────────────────────────────────

  const allCategories: ExerciseCategory[] = useMemo(() => [
    { id: '', name: 'All', slug: '', icon_name: 'grid-outline', color_hex: Colors.primary, display_order: 0 },
    ...categories,
  ], [categories]);

  // ── Render ─────────────────────────────────────────────────────────────────

  const renderItem = useCallback(({ item }: { item: Exercise }) => (
    <ExerciseCard
      exercise={item}
      isFavorited={favoriteIds.has(item.id)}
      onPress={() => openDetail(item.id)}
    />
  ), [favoriteIds]);

  const ListFooter = () => (
    loadingMore ? (
      <View style={{ paddingVertical: Spacing.lg, alignItems: 'center' }}>
        <ActivityIndicator color={Colors.primary} />
      </View>
    ) : null
  );

  const ListEmpty = () => (
    loading ? (
      <View style={styles.skeletonList}>
        {[1, 2, 3, 4, 5].map(i => <SkeletonCard key={i} />)}
      </View>
    ) : (
      <View style={styles.emptyContainer}>
        <Ionicons name="search-outline" size={48} color={Colors.primary} style={{ opacity: 0.3 }} />
        <Text style={styles.emptyTitle}>No exercises found</Text>
        <Text style={styles.emptyDesc}>Try a different search term or adjust your filters.</Text>
      </View>
    )
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* ── Header ────────────────────────────────────────────────────────── */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back-sharp" size={22} color={Colors.onSurface} />
        </TouchableOpacity>
        <View>
          <Text style={styles.headerTitle}>Exercise Library</Text>
          {!loading && (
            <Text style={styles.headerSubtitle}>{totalCount} exercises</Text>
          )}
        </View>
        <TouchableOpacity
          style={[styles.filterToggleBtn, showEquipmentBar && styles.filterToggleBtnActive]}
          onPress={() => setShowEquipmentBar(v => !v)}
        >
          <Ionicons
            name="options-outline"
            size={20}
            color={showEquipmentBar ? Colors.primary : Colors.onSurface}
          />
        </TouchableOpacity>
      </View>

      {/* ── Search Bar ────────────────────────────────────────────────────── */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={18} color={Colors.onSurfaceVariant} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search exercises, muscles…"
          placeholderTextColor={Colors.outlineVariant}
          value={searchText}
          onChangeText={setSearchText}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
        {isSearching && <ActivityIndicator size="small" color={Colors.primary} />}
      </View>

      {/* ── Category Chips ─────────────────────────────────────────────────── */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryStrip}
        style={{ flexGrow: 0, marginBottom: Spacing.sm }}
      >
        {allCategories.map(cat => (
          <CategoryChip
            key={cat.slug}
            cat={cat}
            active={selectedCategorySlug === cat.slug}
            onPress={() => setSelectedCategorySlug(cat.slug)}
          />
        ))}
      </ScrollView>

      {/* ── Equipment Filter Bar ──────────────────────────────────────────── */}
      {showEquipmentBar && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.equipmentStrip}
          style={{ flexGrow: 0, marginBottom: Spacing.sm }}
        >
          {EQUIPMENT_OPTIONS.map(opt => (
            <EquipmentPill
              key={opt.value}
              label={opt.label}
              active={selectedEquipment === opt.value}
              onPress={() => setSelectedEquipment(opt.value)}
            />
          ))}
        </ScrollView>
      )}

      {/* ── Active filter summary ─────────────────────────────────────────── */}
      {(selectedCategorySlug || selectedEquipment) && (
        <View style={styles.filterSummary}>
          <Text style={styles.filterSummaryText}>
            Filters: {[
              selectedCategorySlug && categories.find(c => c.slug === selectedCategorySlug)?.name,
              selectedEquipment && EQUIPMENT_PRETTY[selectedEquipment],
            ].filter(Boolean).join(' + ')}
          </Text>
          <TouchableOpacity onPress={() => { setSelectedCategorySlug(''); setSelectedEquipment(''); }}>
            <Text style={styles.clearFiltersText}>Clear</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ── Exercise List ─────────────────────────────────────────────────── */}
      <FlatList
        data={exercises}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        ListEmptyComponent={ListEmpty}
        ListFooterComponent={ListFooter}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.3}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        removeClippedSubviews
      />

      {/* ── Exercise Detail Sheet ────────────────────────────────────────── */}
      <ExerciseDetailSheet
        exerciseId={detailExerciseId}
        visible={detailVisible}
        onClose={() => setDetailVisible(false)}
        favoriteIds={favoriteIds}
        onFavoriteToggled={handleFavoriteToggled}
      />
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  // Header
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: Spacing.containerMargin,
    marginTop: Spacing.sm, marginBottom: Spacing.md,
    gap: Spacing.md,
  },
  backBtn: {
    width: 40, height: 40, borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceContainerHigh,
    justifyContent: 'center', alignItems: 'center',
    flexShrink: 0,
  },
  headerTitle: { ...Typography.headlineLgMobile, fontSize: 22, color: Colors.onSurface },
  headerSubtitle: { ...Typography.labelMd, fontSize: 11, color: Colors.onSurfaceVariant, marginTop: 1 },
  filterToggleBtn: {
    marginLeft: 'auto', width: 40, height: 40,
    borderRadius: BorderRadius.default, backgroundColor: Colors.surfaceContainerHigh,
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, borderColor: Colors.glassBorder,
  },
  filterToggleBtnActive: {
    borderColor: Colors.primary + '80', backgroundColor: Colors.primary + '18',
  },

  // Search
  searchContainer: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.surfaceContainerLow,
    borderWidth: 1.5, borderColor: Colors.outlineVariant,
    borderRadius: BorderRadius.xl,
    marginHorizontal: Spacing.containerMargin,
    paddingHorizontal: Spacing.md,
    height: 48, marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1, color: Colors.onSurface, ...Typography.bodyMd, fontSize: 15,
  },

  // Category strip
  categoryStrip: {
    paddingHorizontal: Spacing.containerMargin, gap: Spacing.sm,
    paddingRight: Spacing.containerMargin + 8,
  },
  categoryChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingVertical: 7, paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceContainerLow,
    borderWidth: 1, borderColor: Colors.outlineVariant,
  },
  categoryChipText: { ...Typography.labelMd, fontSize: 12, color: Colors.onSurfaceVariant },

  // Equipment strip
  equipmentStrip: {
    paddingHorizontal: Spacing.containerMargin, gap: Spacing.sm,
  },
  pill: {
    paddingVertical: 6, paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full, backgroundColor: Colors.surfaceContainerLow,
    borderWidth: 1, borderColor: Colors.outlineVariant,
  },
  pillActive: { backgroundColor: Colors.primaryContainer, borderColor: Colors.primary },
  pillText: { ...Typography.labelMd, fontSize: 11, color: Colors.onSurfaceVariant },
  pillTextActive: { color: Colors.onPrimaryContainer },

  // Filter summary
  filterSummary: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginHorizontal: Spacing.containerMargin, marginBottom: Spacing.sm,
    backgroundColor: Colors.surfaceContainerLow,
    borderRadius: BorderRadius.default,
    paddingVertical: Spacing.xs, paddingHorizontal: Spacing.md,
  },
  filterSummaryText: { ...Typography.labelMd, fontSize: 11, color: Colors.onSurfaceVariant },
  clearFiltersText: { ...Typography.labelMd, fontSize: 11, color: Colors.primary },

  // List
  listContent: { paddingHorizontal: Spacing.containerMargin, paddingBottom: 120, gap: Spacing.sm },
  skeletonList: { gap: Spacing.sm },

  // Exercise card
  exerciseCard: {
    flexDirection: 'row', backgroundColor: Colors.glassBackground,
    borderWidth: 1, borderColor: Colors.glassBorder,
    borderRadius: BorderRadius.xl, overflow: 'hidden',
  },
  cardAccent: { width: 4 },
  cardBody: { flex: 1, padding: Spacing.md, gap: 6 },
  cardTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  exerciseName: { ...Typography.headlineMd, fontSize: 15, color: Colors.onSurface, flex: 1 },
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  compoundBadge: {
    backgroundColor: Colors.surfaceContainerHighest,
    paddingVertical: 2, paddingHorizontal: 6, borderRadius: 4,
  },
  compoundBadgeText: { ...Typography.labelMd, fontSize: 9, color: Colors.onSurfaceVariant },
  badgesRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: 'rgba(195,192,255,0.1)',
    paddingVertical: 2, paddingHorizontal: 7, borderRadius: 4,
  },
  badgeText: { ...Typography.labelMd, fontSize: 10, color: Colors.primary },
  equipmentRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  equipmentText: { ...Typography.bodyMd, fontSize: 11, color: Colors.outlineVariant, flex: 1 },

  // Skeleton
  skeletonCard: {
    backgroundColor: Colors.surfaceContainerLow, borderRadius: BorderRadius.xl,
    padding: Spacing.md, borderWidth: 1, borderColor: Colors.glassBorder,
  },
  skeletonTitle: { height: 16, backgroundColor: Colors.surfaceContainerHighest, borderRadius: 6, width: '65%' },
  skeletonBadge: { height: 20, width: 55, backgroundColor: Colors.surfaceContainerHighest, borderRadius: 4 },

  // Empty
  emptyContainer: { alignItems: 'center', paddingVertical: Spacing.xxl, gap: Spacing.sm },
  emptyTitle: { ...Typography.headlineMd, fontSize: 18, color: Colors.onSurface },
  emptyDesc: { ...Typography.bodyMd, fontSize: 13, color: Colors.onSurfaceVariant, textAlign: 'center' },
});

// ─── Detail Sheet Styles ────────────────────────────────────────────────────────

const detailStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  sheet: {
    height: height * 0.88,
    backgroundColor: Colors.surfaceContainer,
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
    borderWidth: 1, borderColor: Colors.glassBorder,
    padding: Spacing.lg,
    paddingTop: Spacing.md,
  },
  handle: {
    width: 40, height: 4, borderRadius: 2,
    backgroundColor: Colors.outlineVariant,
    alignSelf: 'center', marginBottom: Spacing.md,
  },
  loadingCenter: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: Spacing.md },
  loadingText: { ...Typography.bodyMd, color: Colors.onSurfaceVariant },

  // Header
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start',
    marginBottom: Spacing.md,
  },
  headerLeft: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'center', flex: 1 },
  categoryDot: { width: 10, height: 10, borderRadius: 5, flexShrink: 0, marginTop: 4 },
  exerciseName: { ...Typography.headlineLgMobile, fontSize: 20, color: Colors.onSurface, lineHeight: 26 },
  categoryLabel: { ...Typography.labelMd, fontSize: 12, color: Colors.onSurfaceVariant, marginTop: 2 },
  headerActions: { flexDirection: 'row', gap: Spacing.sm },
  actionBtn: {
    width: 36, height: 36, borderRadius: BorderRadius.full,
    backgroundColor: Colors.surfaceContainerHigh,
    borderWidth: 1, borderColor: Colors.glassBorder,
    justifyContent: 'center', alignItems: 'center',
  },
  actionBtnActive: { backgroundColor: Colors.primary + '18', borderColor: Colors.primary + '60' },

  // Video
  videoPanel: {
    height: width * 0.42, borderRadius: BorderRadius.xl,
    backgroundColor: Colors.surfaceContainerLow,
    borderWidth: 1, overflow: 'hidden', marginBottom: Spacing.md,
  },
  videoPlaceholder: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  videoLabel: { ...Typography.labelMd, fontSize: 13, marginTop: Spacing.sm },
  videoBadge: {
    position: 'absolute', top: Spacing.sm, left: Spacing.sm,
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingVertical: 4, paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.default, borderWidth: 1,
  },
  videoBadgeText: { ...Typography.labelMd, fontSize: 11 },
  videoCountBadge: {
    position: 'absolute', bottom: Spacing.sm, right: Spacing.sm,
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(5,20,36,0.75)',
    paddingVertical: 3, paddingHorizontal: 8,
    borderRadius: BorderRadius.full,
  },
  videoCountText: { ...Typography.labelMd, fontSize: 10, color: Colors.onSurface },

  // Meta bento
  metaGrid: {
    flexDirection: 'row', backgroundColor: Colors.surfaceContainerLow,
    borderRadius: BorderRadius.xl, borderWidth: 1, borderColor: Colors.glassBorder,
    padding: Spacing.md, marginBottom: Spacing.md,
  },
  metaCell: { flex: 1, alignItems: 'center' },
  metaDivider: { width: 1, backgroundColor: Colors.outlineVariant, opacity: 0.3 },
  metaLabel: { ...Typography.labelMd, fontSize: 9, color: Colors.outlineVariant, textTransform: 'uppercase', letterSpacing: 0.5 },
  metaValue: { ...Typography.bodyMd, fontFamily: 'Inter-SemiBold', fontSize: 12, color: Colors.onSurface, marginTop: 3, textAlign: 'center' },

  // PR Badge
  prBadge: { borderRadius: BorderRadius.xl, overflow: 'hidden', marginBottom: Spacing.md },
  prGradient: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    padding: Spacing.md, borderRadius: BorderRadius.xl,
    borderWidth: 1, borderColor: Colors.tertiary + '30',
  },
  prTrophy: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: Colors.tertiary + '22',
    justifyContent: 'center', alignItems: 'center',
  },
  prLabel: { ...Typography.labelMd, fontSize: 10, color: Colors.tertiary, textTransform: 'uppercase' },
  prValue: { ...Typography.bodyMd, fontFamily: 'Inter-SemiBold', fontSize: 13, color: Colors.onSurface, marginTop: 2 },

  // Description
  description: {
    ...Typography.bodyMd, fontSize: 14, color: Colors.onSurfaceVariant,
    lineHeight: 22, marginBottom: Spacing.md,
  },

  // Equipment tags
  equipmentWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.md },
  equipmentTag: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: Colors.surfaceContainerHigh,
    paddingVertical: 4, paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.full, borderWidth: 1, borderColor: Colors.glassBorder,
  },
  equipmentTagText: { ...Typography.labelMd, fontSize: 11, color: Colors.onSurfaceVariant },

  // Tab bar
  tabBar: {
    flexDirection: 'row', gap: Spacing.sm,
    marginBottom: Spacing.md, borderBottomWidth: 1,
    borderBottomColor: Colors.outlineVariant + '30', paddingBottom: Spacing.sm,
  },
  tab: {
    paddingVertical: Spacing.xs, paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full,
  },
  tabActive: { backgroundColor: Colors.primaryContainer },
  tabText: { ...Typography.labelMd, fontSize: 12, color: Colors.onSurfaceVariant },
  tabTextActive: { color: Colors.onPrimaryContainer },

  // Steps
  stepsContainer: { gap: Spacing.md },
  stepRow: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  stepBubble: {
    width: 26, height: 26, borderRadius: 13,
    justifyContent: 'center', alignItems: 'center', flexShrink: 0,
  },
  stepNum: { ...Typography.labelMd, fontSize: 12, color: '#fff' },
  stepText: { ...Typography.bodyMd, fontSize: 14, color: Colors.onSurfaceVariant, flex: 1, lineHeight: 21 },
  tipRow: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start' },
  tipText: { ...Typography.bodyMd, fontSize: 14, color: Colors.onSurfaceVariant, flex: 1, lineHeight: 21 },
  emptyTabText: { ...Typography.bodyMd, fontSize: 14, color: Colors.outlineVariant, textAlign: 'center', paddingVertical: Spacing.lg },

  // Muscles
  muscleSection: { gap: Spacing.sm },
  muscleSectionLabel: { ...Typography.labelMd, fontSize: 10, color: Colors.outlineVariant, textTransform: 'uppercase', letterSpacing: 0.5 },
  musclePill: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    paddingVertical: Spacing.sm, paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full, borderWidth: 1, alignSelf: 'flex-start',
  },
  muscleIndicator: { width: 8, height: 8, borderRadius: 4 },
  musclePillText: { ...Typography.labelMd, fontSize: 13 },
  musclePillSecondary: {
    backgroundColor: Colors.surfaceContainerHigh, borderWidth: 1,
    borderColor: Colors.glassBorder, paddingVertical: 4,
    paddingHorizontal: Spacing.sm, borderRadius: BorderRadius.full,
  },
  musclePillSecondaryText: { ...Typography.labelMd, fontSize: 11, color: Colors.onSurfaceVariant },
  uniRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.tertiary + '15', borderRadius: BorderRadius.default,
    padding: Spacing.sm,
  },
  uniText: { ...Typography.bodyMd, fontSize: 12, color: Colors.onSurfaceVariant },
});
