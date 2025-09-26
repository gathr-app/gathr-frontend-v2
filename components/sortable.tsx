/* eslint-disable @typescript-eslint/no-explicit-any */

// HorizontalSortable.tsx

// ============================================================================
// 1. IMPORTS
// ============================================================================
// React and React Native
import React, {
  memo,
  useCallback,
  createContext,
  useContext,
  useState,
  useRef,
  useMemo,
  useEffect,
  forwardRef,
  useImperativeHandle,
  ReactNode,
  JSX,
} from "react";
import { StyleSheet, StyleProp, ViewStyle } from "react-native";

// Reanimated and Gesture Handler
import Animated, {
  scrollTo,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
  SharedValue,
} from "react-native-reanimated";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
  FlatList,
  ScrollView,
} from "react-native-gesture-handler";
import type { PanGesture } from "react-native-gesture-handler";
import { scheduleOnRN } from "react-native-worklets";

// ============================================================================
// 2. TYPES
// (Sourced and adapted from types/context.ts and types/sortable.ts)
// ============================================================================

// --- Enums ---
export enum HorizontalScrollDirection {
  None = "none",
  Left = "left",
  Right = "right",
}

// --- Context & Provider Types ---
export type DropAlignment =
  | "center"
  | "top-left"
  | "top-center"
  | "top-right"
  | "center-left"
  | "center-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

export interface DropOffset {
  x: number;
  y: number;
}

export interface DroppedItemsMap<TData = unknown> {
  [draggableId: string]: {
    droppableId: string;
    data: TData;
  };
}

export interface DropSlot<TData = unknown> {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  onDrop: (data: TData) => void;
  dropAlignment?: DropAlignment;
  dropOffset?: DropOffset;
  capacity?: number;
}

export type PositionUpdateListener = () => void;

export interface SlotsContextValue<TData = unknown> {
  register: (id: number, slot: DropSlot<TData>) => void;
  unregister: (id: number) => void;
  getSlots: () => Record<number, DropSlot<TData>>;
  isRegistered: (id: number) => boolean;
  setActiveHoverSlot: (id: number | null) => void;
  activeHoverSlotId: number | null;
  registerPositionUpdateListener: (
    id: string,
    listener: PositionUpdateListener
  ) => void;
  unregisterPositionUpdateListener: (id: string) => void;
  requestPositionUpdate: () => void;
  registerDroppedItem: (
    draggableId: string,
    droppableId: string,
    itemData: any
  ) => void;
  unregisterDroppedItem: (draggableId: string) => void;
  getDroppedItems: () => DroppedItemsMap<any>;
  hasAvailableCapacity: (droppableId: string) => boolean;
  onDragging?: (payload: {
    x: number;
    y: number;
    tx: number;
    ty: number;
    itemData: any;
  }) => void;
  onDragStart?: (data: any) => void;
  onDragEnd?: (data: any) => void;
}

export interface DropProviderProps {
  children: ReactNode;
  onLayoutUpdateComplete?: () => void;
  onDroppedItemsUpdate?: (droppedItems: DroppedItemsMap) => void;
  onDragging?: (payload: {
    x: number;
    y: number;
    tx: number;
    ty: number;
    itemData: any;
  }) => void;
  onDragStart?: (data: any) => void;
  onDragEnd?: (data: any) => void;
}

export interface DropProviderRef {
  requestPositionUpdate: () => void;
  getDroppedItems: () => DroppedItemsMap;
}

// --- Sortable Types ---
export interface SortableData {
  id: string;
}

export interface UseHorizontalSortableListOptions<TData extends SortableData> {
  data: TData[];
  itemWidth: number;
  gap?: number;
  paddingHorizontal?: number;
  itemKeyExtractor?: (item: TData, index: number) => string;
}

export interface UseHorizontalSortableListReturn<TData extends SortableData> {
  positions: SharedValue<{ [id: string]: number }>;
  scrollX: SharedValue<number>;
  autoScroll: SharedValue<HorizontalScrollDirection>;
  scrollViewRef: React.RefObject<any>;
  dropProviderRef: React.RefObject<DropProviderRef>;
  handleScroll: (event: any) => void;
  handleScrollEnd: () => void;
  contentWidth: number;
  getItemProps: (
    item: TData,
    index: number
  ) => {
    id: string;
    positions: SharedValue<{ [id: string]: number }>;
    leftBound: SharedValue<number>;
    autoScrollDirection: SharedValue<HorizontalScrollDirection>;
    itemsCount: number;
    itemWidth: number;
    gap: number;
    paddingHorizontal: number;
  };
}

export interface UseHorizontalSortableOptions {
  id: string;
  positions: SharedValue<{ [id: string]: number }>;
  initialIndex: number;
  leftBound: SharedValue<number>;
  autoScrollDirection: SharedValue<HorizontalScrollDirection>;
  itemsCount: number;
  itemWidth: number;
  gap?: number;
  paddingHorizontal?: number;
  containerWidth?: number;
  onMove?: (id: string, from: number, to: number) => void;
  onDragStart?: (id: string, position: number) => void;
  onDrop?: (
    id: string,
    position: number,
    allPositions?: { [id: string]: number }
  ) => void;
  onDragging?: (
    id: string,
    overItemId: string | null,
    xPosition: number
  ) => void;
  children?: ReactNode;
  handleComponent?: React.ComponentType<any>;
}

export interface UseHorizontalSortableReturn {
  animatedStyle: StyleProp<ViewStyle>;
  panGesture: PanGesture;
  isMoving: boolean;
  hasHandle: boolean;
}

export interface SortableItemProps<T> {
  id: string;
  data: T;
  positions: SharedValue<{ [id: string]: number }>;
  initialIndex: number;
  leftBound: SharedValue<number>;
  autoScrollDirection: SharedValue<HorizontalScrollDirection>;
  itemsCount: number;
  itemWidth: number;
  gap?: number;
  paddingHorizontal?: number;
  containerWidth?: number;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  animatedStyle?: StyleProp<ViewStyle>;
  onMove?: (id: string, from: number, to: number) => void;
  onDragStart?: (id: string, position: number) => void;
  onDrop?: (
    id: string,
    position: number,
    allPositions?: { [id: string]: number }
  ) => void;
  onDragging?: (
    id: string,
    overItemId: string | null,
    xPosition: number
  ) => void;
}

export interface SortableProps<TData extends SortableData> {
  data: TData[];
  renderItem: (props: SortableRenderItemProps<TData>) => ReactNode;
  itemWidth: number;
  gap?: number;
  paddingHorizontal?: number;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  itemKeyExtractor?: (item: TData, index: number) => string;
  useFlatList?: boolean;
}

export interface SortableRenderItemProps<TData extends SortableData> {
  item: TData;
  index: number;
  id: string;
  positions: SharedValue<{ [id: string]: number }>;
  initialIndex: number;
  leftBound: SharedValue<number>;
  autoScrollDirection: SharedValue<HorizontalScrollDirection>;
  itemsCount: number;
  itemWidth: number;
  gap: number;
  paddingHorizontal: number;
}

export interface SortableContextValue {
  panGesture: PanGesture;
}

export interface SortableHandleProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

// ============================================================================
// 3. UTILITIES
// (Sourced from components/sortableUtils.ts)
// ============================================================================
export function clamp(value: number, lowerBound: number, upperBound: number) {
  "worklet";
  return Math.max(lowerBound, Math.min(value, upperBound));
}

export function objectMove(
  object: { [id: string]: number },
  from: number,
  to: number
) {
  "worklet";
  const newObject = Object.assign({}, object);
  for (const id in object) {
    if (object[id] === from) newObject[id] = to;
    if (object[id] === to) newObject[id] = from;
  }
  return newObject;
}

export function listToObject<T extends { id: string }>(list: T[]) {
  const values = Object.values(list);
  const object: { [id: string]: number } = {};
  for (let i = 0; i < values.length; i++) {
    object[values[i].id] = i;
  }
  return object;
}

export function getItemXPosition(
  position: number,
  itemWidth: number,
  gap = 0,
  paddingHorizontal = 0
) {
  "worklet";
  return paddingHorizontal + position * (itemWidth + gap);
}

export function getContentWidth(
  itemsCount: number,
  itemWidth: number,
  gap = 0,
  paddingHorizontal = 0
) {
  "worklet";
  if (itemsCount === 0) return paddingHorizontal * 2;
  const totalItemsWidth = itemsCount * itemWidth;
  const totalGaps = Math.max(0, itemsCount - 1) * gap;
  return totalItemsWidth + totalGaps + paddingHorizontal * 2;
}

export function setHorizontalPosition(
  positionX: number,
  itemsCount: number,
  positions: SharedValue<{ [id: string]: number }>,
  id: string,
  itemWidth: number,
  gap = 0,
  paddingHorizontal = 0
) {
  "worklet";
  const adjustedX = positionX - paddingHorizontal;
  const itemWithGapWidth = itemWidth + gap;
  const newPosition = clamp(
    Math.round(adjustedX / itemWithGapWidth),
    0,
    itemsCount - 1
  );

  if (newPosition !== positions.value[id]) {
    positions.value = objectMove(
      positions.value,
      positions.value[id],
      newPosition
    );
  }
}

export function setHorizontalAutoScroll(
  positionX: number,
  leftBound: number,
  rightBound: number,
  scrollThreshold: number,
  autoScrollDirection: SharedValue<HorizontalScrollDirection>
) {
  "worklet";
  const effectiveThreshold = Math.max(scrollThreshold, 60);
  const leftEdge = leftBound + effectiveThreshold;
  const rightEdge = rightBound - effectiveThreshold;

  if (positionX < leftEdge) {
    autoScrollDirection.value = HorizontalScrollDirection.Left;
  } else if (positionX > rightEdge) {
    autoScrollDirection.value = HorizontalScrollDirection.Right;
  } else {
    autoScrollDirection.value = HorizontalScrollDirection.None;
  }
}

export const dataHash = (data: any[]): string => {
  const str = data.reduce((acc, item) => acc + item.id, "");
  let hash = 0;
  for (let i = 0, len = str.length; i < len; i++) {
    const chr = str.charCodeAt(i);
    hash = (hash << 5) - hash + chr;
    hash |= 0;
  }
  return hash.toString();
};

// ============================================================================
// 4. CONTEXT
// (Sourced from context/DropContext.tsx)
// ============================================================================
const defaultSlotsContextValue: SlotsContextValue<any> = {
  register: () => {},
  unregister: () => {},
  getSlots: () => ({}),
  isRegistered: () => false,
  setActiveHoverSlot: () => {},
  activeHoverSlotId: null,
  registerPositionUpdateListener: () => {},
  unregisterPositionUpdateListener: () => {},
  requestPositionUpdate: () => {},
  registerDroppedItem: () => {},
  unregisterDroppedItem: () => {},
  getDroppedItems: () => ({}),
  hasAvailableCapacity: () => false,
  onDragging: () => {},
  onDragStart: undefined,
  onDragEnd: undefined,
};

export const SlotsContext = createContext<SlotsContextValue<any>>(
  defaultSlotsContextValue
);

export const DropProvider = forwardRef<DropProviderRef, DropProviderProps>(
  (
    {
      children,
      onLayoutUpdateComplete,
      onDroppedItemsUpdate,
      onDragging,
      onDragStart,
      onDragEnd,
    },
    ref
  ) => {
    const slotsRef = useRef<Record<number, DropSlot<any>>>({});
    const [activeHoverSlotId, setActiveHoverSlotIdState] = useState<
      number | null
    >(null);
    const [droppedItems, setDroppedItems] = useState<DroppedItemsMap>({});
    const positionUpdateListenersRef = useRef<
      Record<string, PositionUpdateListener>
    >({});

    const registerPositionUpdateListener = useCallback(
      (id: string, listener: PositionUpdateListener) => {
        positionUpdateListenersRef.current[id] = listener;
      },
      []
    );

    const unregisterPositionUpdateListener = useCallback((id: string) => {
      delete positionUpdateListenersRef.current[id];
    }, []);

    useEffect(() => {
      onDroppedItemsUpdate?.(droppedItems);
    }, [droppedItems, onDroppedItemsUpdate]);

    const registerDroppedItem = useCallback(
      (draggableId: string, droppableId: string, itemData: any) => {
        setDroppedItems((prev) => ({
          ...prev,
          [draggableId]: { droppableId, data: itemData },
        }));
      },
      []
    );

    const unregisterDroppedItem = useCallback((draggableId: string) => {
      setDroppedItems((prev) => {
        const newItems = { ...prev };
        delete newItems[draggableId];
        return newItems;
      });
    }, []);

    const getDroppedItems = useCallback(() => droppedItems, [droppedItems]);

    const internalRequestPositionUpdate = useCallback(() => {
      Object.values(positionUpdateListenersRef.current).forEach((listener) =>
        listener()
      );
      onLayoutUpdateComplete?.();
    }, [onLayoutUpdateComplete]);

    useImperativeHandle(ref, () => ({
      requestPositionUpdate: internalRequestPositionUpdate,
      getDroppedItems,
    }));

    const hasAvailableCapacity = useCallback(
      (droppableId: string) => {
        const droppedCount = Object.values(droppedItems).filter(
          (item) => item.droppableId === droppableId
        ).length;
        const droppableSlot = Object.values(slotsRef.current).find(
          (slot) => slot.id === droppableId
        );
        if (!droppableSlot) return false;
        const capacity = droppableSlot.capacity ?? 1;
        return droppedCount < capacity;
      },
      [droppedItems]
    );

    const handleDragStart = useCallback(
      (data: any) => {
        onDragStart?.(data);
        internalRequestPositionUpdate();
      },
      [onDragStart, internalRequestPositionUpdate]
    );

    const contextValue = useMemo<SlotsContextValue<any>>(
      () => ({
        register: (id, slot) => {
          slotsRef.current[id] = slot;
        },
        unregister: (id) => {
          delete slotsRef.current[id];
        },
        isRegistered: (id) => slotsRef.current[id] !== undefined,
        getSlots: () => slotsRef.current,
        setActiveHoverSlot: (id) => setActiveHoverSlotIdState(id),
        activeHoverSlotId,
        registerPositionUpdateListener,
        unregisterPositionUpdateListener,
        requestPositionUpdate: internalRequestPositionUpdate,
        registerDroppedItem,
        unregisterDroppedItem,
        getDroppedItems,
        hasAvailableCapacity,
        onDragging,
        onDragStart: handleDragStart,
        onDragEnd,
      }),
      [
        activeHoverSlotId,
        registerPositionUpdateListener,
        unregisterPositionUpdateListener,
        internalRequestPositionUpdate,
        registerDroppedItem,
        unregisterDroppedItem,
        getDroppedItems,
        hasAvailableCapacity,
        onDragging,
        handleDragStart,
        onDragEnd,
      ]
    );

    return (
      <SlotsContext.Provider value={contextValue}>
        {children}
      </SlotsContext.Provider>
    );
  }
);
DropProvider.displayName = "DropProvider";

// ============================================================================
// 5. HOOKS
// ============================================================================

// --- Hook for the list container ---
// (Sourced from hooks/useHorizontalSortableList.ts)
function useHorizontalSortableList<TData extends { id: string }>(
  options: UseHorizontalSortableListOptions<TData>
): UseHorizontalSortableListReturn<TData> {
  const {
    data,
    itemWidth,
    gap = 0,
    paddingHorizontal = 0,
    itemKeyExtractor = (item) => item.id,
  } = options;

  const positions = useSharedValue(listToObject(data));
  const scrollX = useSharedValue(0);
  const autoScroll = useSharedValue(HorizontalScrollDirection.None);
  const scrollViewRef = useAnimatedRef<any>();
  const dropProviderRef = useRef<DropProviderRef>(null!);

  useAnimatedReaction(
    () => scrollX.value,
    (scrolling) => scrollTo(scrollViewRef, scrolling, 0, false)
  );

  const handleScroll = useAnimatedScrollHandler((event) => {
    scrollX.value = event.contentOffset.x;
  });

  const handleScrollEnd = useCallback(() => {
    const timeout = setTimeout(
      () => dropProviderRef.current?.requestPositionUpdate(),
      50
    );
    return () => clearTimeout(timeout);
  }, []);

  const contentWidth = getContentWidth(
    data.length,
    itemWidth,
    gap,
    paddingHorizontal
  );

  const getItemProps = useCallback(
    (item: TData, index: number) => ({
      id: itemKeyExtractor(item, index),
      positions,
      leftBound: scrollX,
      autoScrollDirection: autoScroll,
      itemsCount: data.length,
      itemWidth,
      gap,
      paddingHorizontal,
    }),
    [
      data.length,
      itemWidth,
      gap,
      paddingHorizontal,
      itemKeyExtractor,
      positions,
      scrollX,
      autoScroll,
    ]
  );

  return {
    positions,
    scrollX,
    autoScroll,
    scrollViewRef,
    dropProviderRef,
    handleScroll,
    handleScrollEnd,
    contentWidth,
    getItemProps,
  };
}

// --- Hook for individual sortable items ---
// (Sourced from hooks/useHorizontalSortable.ts)
function useHorizontalSortable(
  options: UseHorizontalSortableOptions
): UseHorizontalSortableReturn {
  const {
    id,
    positions,
    initialIndex,
    leftBound,
    autoScrollDirection,
    itemsCount,
    itemWidth,
    gap = 0,
    paddingHorizontal = 0,
    containerWidth = 500,
    onMove,
    onDragStart,
    onDrop,
    onDragging,
    children,
    handleComponent,
  } = options;

  const [isMoving, setIsMoving] = useState(false);
  const [hasHandle, setHasHandle] = useState(false);
  const movingSV = useSharedValue(false);

  const initialLeft = getItemXPosition(
    initialIndex,
    itemWidth,
    gap,
    paddingHorizontal
  );
  const positionX = useSharedValue(initialLeft);
  const left = useSharedValue(initialLeft);
  const rightBound = useDerivedValue(() => leftBound.value + containerWidth);

  // For Gesture API
  const initialX = useSharedValue(0);
  const initialScroll = useSharedValue(0);

  useEffect(() => {
    if (!children || !handleComponent) return setHasHandle(false);
    const checkForHandle = (child: React.ReactNode): boolean => {
      if (React.isValidElement<{ children?: React.ReactNode }>(child)) {
        if (child.type === handleComponent) return true;
        if (child.props.children)
          return React.Children.toArray(child.props.children).some(
            checkForHandle
          );
      }
      return false;
    };
    setHasHandle(React.Children.toArray(children).some(checkForHandle));
  }, [children, handleComponent]);

  useAnimatedReaction(
    () => positionX.value,
    (currentX, previousX) => {
      if (!movingSV.value || currentX === null || currentX === previousX) return;
      left.value = currentX;
      setHorizontalPosition(
        currentX,
        itemsCount,
        positions,
        id,
        itemWidth,
        gap,
        paddingHorizontal
      );
      setHorizontalAutoScroll(
        currentX,
        leftBound.value,
        rightBound.value,
        itemWidth,
        autoScrollDirection
      );
      if (onDragging) {
        scheduleOnRN(onDragging, id, null, Math.round(currentX));
      }
    }
  );

  useAnimatedReaction(
    () => positions.value[id],
    (currentPos, previousPos) => {
      if (
        !movingSV.value &&
        currentPos !== null &&
        previousPos !== null &&
        currentPos !== previousPos
      ) {
        const newLeft = getItemXPosition(
          currentPos,
          itemWidth,
          gap,
          paddingHorizontal
        );
        left.value = withSpring(newLeft);
        if (onMove) scheduleOnRN(onMove, id, previousPos, currentPos);
      }
    }
  );

  const panGesture = Gesture.Pan()
    .onStart(() => {
      "worklet";
      movingSV.value = true;
      initialX.value = left.value;
      initialScroll.value = leftBound.value;
      scheduleOnRN(setIsMoving, true);
      if (onDragStart) {
        scheduleOnRN(onDragStart, id, positions.value[id]);
      }
    })
    .onUpdate((event) => {
      "worklet";
      const scrollDelta = leftBound.value - initialScroll.value;
      positionX.value = initialX.value + event.translationX + scrollDelta;
    })
    .onEnd(() => {
      "worklet";
      const finalPos = getItemXPosition(
        positions.value[id],
        itemWidth,
        gap,
        paddingHorizontal
      );
      left.value = withTiming(finalPos);
      autoScrollDirection.value = HorizontalScrollDirection.None;
      if (onDrop) {
        scheduleOnRN(onDrop, id, positions.value[id], positions.value);
      }
    })
    .onFinalize(() => {
      "worklet";
      movingSV.value = false;
      scheduleOnRN(setIsMoving, false);
    });

  const animatedStyle = useAnimatedStyle(() => ({
    position: "absolute",
    top: 0,
    bottom: 0,
    left: left.value,
    width: itemWidth,
    zIndex: movingSV.value ? 100 : 0,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: withSpring(movingSV.value ? 0.2 : 0),
    shadowRadius: 5,
    elevation: withSpring(movingSV.value ? 5 : 0),
    transform: [{ scale: withSpring(movingSV.value ? 1.05 : 1) }],
  }));

  return { animatedStyle, panGesture, isMoving, hasHandle };
}

// ============================================================================
// 6. COMPONENTS
// ============================================================================

// --- Sortable Item Component ---
// (Sourced from components/SortableItem.tsx)
const SortableContext = createContext<SortableContextValue | null>(null);

const SortableHandle = ({ children, style }: SortableHandleProps) => {
  const sortableContext = useContext(SortableContext);
  if (!sortableContext) {
    return null;
  }
  return (
    <GestureDetector gesture={sortableContext.panGesture}>
      <Animated.View style={style}>{children}</Animated.View>
    </GestureDetector>
  );
};

function HorizontalSortableItem<T>({
  id,
  positions,
  initialIndex,
  leftBound,
  autoScrollDirection,
  itemsCount,
  itemWidth,
  gap = 0,
  paddingHorizontal = 0,
  containerWidth,
  children,
  style,
  animatedStyle: customAnimatedStyle,
  onMove,
  onDragStart,
  onDrop,
  onDragging,
}: SortableItemProps<T>) {
  const { animatedStyle, panGesture, hasHandle } = useHorizontalSortable({
    id,
    positions,
    initialIndex,
    leftBound,
    autoScrollDirection,
    itemsCount,
    itemWidth,
    gap,
    paddingHorizontal,
    containerWidth,
    onMove,
    onDragStart,
    onDrop,
    onDragging,
    children,
    handleComponent: SortableHandle,
  });

  const combinedAnimatedStyle = [animatedStyle, customAnimatedStyle];
  const contextValue: SortableContextValue = { panGesture };

  const content = (
    <Animated.View style={combinedAnimatedStyle}>
      <SortableContext.Provider value={contextValue}>
        <Animated.View style={style}>{children}</Animated.View>
      </SortableContext.Provider>
    </Animated.View>
  );

  if (hasHandle) return content;

  const itemGesture = panGesture
    .activateAfterLongPress(200)
    .shouldCancelWhenOutside(false);

  return <GestureDetector gesture={itemGesture}>{content}</GestureDetector>;
}
HorizontalSortableItem.Handle = SortableHandle;

// --- Main Sortable Component ---
// (Sourced and adapted from components/Sortable.tsx)
const AnimatedFlatList = Animated.createAnimatedComponent(FlatList);
const AnimatedScrollView = Animated.createAnimatedComponent(ScrollView);

function SortableComponent<TData extends { id: string }>({
  data,
  renderItem,
  itemWidth,
  gap = 0,
  paddingHorizontal = 0,
  style,
  contentContainerStyle,
  itemKeyExtractor = (item) => item.id,
  useFlatList = true,
}: SortableProps<TData>) {
  if (!itemWidth) {
    throw new Error("itemWidth is required for horizontal Sortable");
  }

  const {
    scrollViewRef,
    dropProviderRef,
    handleScroll,
    handleScrollEnd,
    contentWidth,
    getItemProps,
  } = useHorizontalSortableList<TData>({
    data,
    itemWidth,
    gap,
    paddingHorizontal,
    itemKeyExtractor,
  });

  const memoizedRenderItem = useCallback(
    ({ item, index }: { item: TData; index: number }) => {
      const itemProps = getItemProps(item, index);
      const sortableItemProps: SortableRenderItemProps<TData> = {
        item,
        index,
        initialIndex: index,
        ...itemProps,
      };
      return renderItem(sortableItemProps) as React.ReactElement;
    },
    [getItemProps, renderItem]
  );

  const sharedProps = {
    horizontal: true,
    onScroll: handleScroll,
    scrollEventThrottle: 16,
    style: [styles.scrollView, style],
    contentContainerStyle: [{ width: contentWidth }, contentContainerStyle],
    onScrollEndDrag: handleScrollEnd,
    onMomentumScrollEnd: handleScrollEnd,
    simultaneousHandlers: dropProviderRef,
    showsHorizontalScrollIndicator: false,
  };

  return (
    <GestureHandlerRootView style={styles.flex}>
      <DropProvider ref={dropProviderRef}>
        {useFlatList ? (
          <AnimatedFlatList
            {...sharedProps}
            ref={scrollViewRef}
            data={data}
            keyExtractor={itemKeyExtractor as any}
            renderItem={memoizedRenderItem as any}
          />
        ) : (
          <AnimatedScrollView {...sharedProps} ref={scrollViewRef}>
            {data.map((item, index) => {
              const itemProps = getItemProps(item, index);
              const sortableItemProps: SortableRenderItemProps<TData> = {
                item,
                index,
                initialIndex: index,
                ...itemProps,
              };
              return renderItem(sortableItemProps);
            })}
          </AnimatedScrollView>
        )}
      </DropProvider>
    </GestureHandlerRootView>
  );
}

// ============================================================================
// 7. STYLES
// ============================================================================
const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
    position: "relative",
  },
});

// ============================================================================
// 8. EXPORT
// ============================================================================

/**
 * A high-level component for creating horizontal sortable lists with smooth reordering animations.
 *
 * @template TData - The type of data items in the list (must extend `{ id: string }`)
 * @param {SortableProps<TData>} props - Configuration props for the sortable list.
 *
 * @example
 * ```tsx
 * function HorizontalTagList() {
 *   const [tags, setTags] = useState(initialTags);
 *
 *   const renderTag = ({ item, ...props }) => (
 *     <Sortable.Item key={item.id} {...props}>
 *       <View style={[styles.tag, { backgroundColor: item.color }]}>
 *         <Text style={styles.tagText}>{item.label}</Text>
 *       </View>
 *     </Sortable.Item>
 *   );
 *
 *   return (
 *     <Sortable
 *       data={tags}
 *       renderItem={renderTag}
 *       itemWidth={120}
 *       gap={12}
 *       paddingHorizontal={16}
 *     />
 *   );
 * }
 * ```
 */
function typedMemo<T extends SortableData>(
  component: (props: SortableProps<T>) => JSX.Element
) {
  return memo(component) as (props: SortableProps<T>) => JSX.Element;
}

const FinalSortableComponent = typedMemo(<TData extends SortableData>(
  { data, ...props }: SortableProps<TData>
) => (
  <SortableComponent data={data} {...props} key={dataHash(data)} />
));

export const Sortable = Object.assign(FinalSortableComponent, {
  Item: HorizontalSortableItem,
});
