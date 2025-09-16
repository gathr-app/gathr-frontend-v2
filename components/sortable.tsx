import React, {
  memo,
  useCallback,
  createContext,
  useContext,
  useState,
  useRef,
  useEffect,
  useMemo,
  forwardRef,
  useImperativeHandle,
  ReactNode,
} from "react";
import {
  StyleSheet,
  StyleProp,
  ViewStyle,
  View,
  LayoutChangeEvent,
} from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  runOnJS,
  runOnUI,
  useAnimatedReaction,
  useDerivedValue,
  SharedValue,
  scrollTo,
  useAnimatedRef,
  useAnimatedScrollHandler,
} from "react-native-reanimated";
import {
  GestureHandlerRootView,
  ScrollView,
  Gesture,
  GestureDetector,
} from "react-native-gesture-handler";

// =================================================================
// TYPES
// All necessary type definitions for Sortable functionality.
// =================================================================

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

interface DropProviderProps {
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

export interface SortableItemProps<T> {
  id: string;
  data: T;
  positions: SharedValue<{ [id: string]: number }>;
  leftBound: SharedValue<number>;
  itemsCount: number;
  itemWidth: number;
  gap?: number;
  paddingHorizontal?: number;
  containerWidth: number;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  animatedStyle?: StyleProp<ViewStyle>;
  onMove?: (id: string, from: number, to: number) => void;
  onDragStart?: (id: string, position: number) => void;
  onDrop?: (id: string, position: number) => void;
  onDragging?: (
    id: string,
    overItemId: string | null,
    xPosition: number
  ) => void;
}

export interface SortableProps<TData> {
  data: TData[];
  renderItem: (props: SortableRenderItemProps<TData>) => ReactNode;
  itemWidth: number;
  gap?: number;
  paddingHorizontal?: number;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  itemKeyExtractor?: (item: TData, index: number) => string;
}

export interface SortableRenderItemProps<TData> {
  item: TData;
  index: number;
  id: string;
  positions: SharedValue<{ [id: string]: number }>;
  leftBound: SharedValue<number>;
  itemsCount: number;
  itemWidth: number;
  gap: number;
  paddingHorizontal: number;
  containerWidth: number;
}

export interface SortableContextValue {
  gesture: any;
}

export interface SortableHandleProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export interface UseHorizontalSortableOptions<T> {
  id: string;
  initialIndex: number;
  positions: SharedValue<{ [id: string]: number }>;
  leftBound: SharedValue<number>;
  itemsCount: number;
  itemWidth: number;
  containerWidth: number;
  gap?: number;
  paddingHorizontal?: number;
  onMove?: (id: string, from: number, to: number) => void;
  onDragStart?: (id: string, position: number) => void;
  onDrop?: (id: string, position: number) => void;
  onDragging?: (
    id: string,
    overItemId: string | null,
    xPosition: number
  ) => void;
  children?: React.ReactNode;
  handleComponent?: React.ComponentType<any>;
}

export interface UseHorizontalSortableReturn {
  animatedStyle: StyleProp<ViewStyle>;
  gesture: any;
  isMoving: boolean;
  hasHandle: boolean;
}

export interface UseHorizontalSortableListOptions<TData> {
  data: TData[];
  itemWidth: number;
  gap?: number;
  paddingHorizontal?: number;
  itemKeyExtractor?: (item: TData, index: number) => string;
}

export interface UseHorizontalSortableListReturn<TData> {
  positions: any;
  scrollX: any;
  scrollViewRef: any;
  dropProviderRef: React.RefObject<DropProviderRef>;
  handleScroll: any;
  handleScrollEnd: () => void;
  contentWidth: number;
  getItemProps: (
    item: TData,
    index: number
  ) => {
    id: string;
    positions: any;
    leftBound: any;
    itemsCount: number;
    itemWidth: number;
    gap: number;
    paddingHorizontal: number;
  };
}

// =================================================================
// UTILS
// Helper functions for sortable logic.
// =================================================================

function clamp(value: number, lowerBound: number, upperBound: number) {
  "worklet";
  return Math.max(lowerBound, Math.min(value, upperBound));
}

function objectMove(
  object: { [id: string]: number },
  from: number,
  to: number
) {
  "worklet";
  const newObject = Object.assign({}, object);
  const movedUp = to < from;

  for (const id in object) {
    if (object[id] === from) {
      newObject[id] = to;
      continue;
    }

    const currentPosition = object[id];
    if (movedUp && currentPosition >= to && currentPosition < from) {
      newObject[id]++;
    } else if (!movedUp && currentPosition <= to && currentPosition > from) {
      newObject[id]--;
    }
  }

  return newObject;
}

function listToObject<T extends { id: string }>(list: T[]) {
  const values = Object.values(list);
  const object: { [id: string]: number } = {};

  for (let i = 0; i < values.length; i++) {
    object[values[i].id] = i;
  }

  return object;
}

function getItemXPosition(
  position: number,
  itemWidth: number,
  gap: number = 0,
  paddingHorizontal: number = 0
) {
  "worklet";
  return paddingHorizontal + position * (itemWidth + gap);
}

function getContentWidth(
  itemsCount: number,
  itemWidth: number,
  gap: number = 0,
  paddingHorizontal: number = 0
) {
  "worklet";
  if (itemsCount === 0) return paddingHorizontal * 2;

  const totalItemsWidth = itemsCount * itemWidth;
  const totalGaps = Math.max(0, itemsCount - 1) * gap;
  return totalItemsWidth + totalGaps + paddingHorizontal * 2;
}

function setHorizontalPosition(
  positionX: number,
  itemsCount: number,
  positions: SharedValue<{ [id: string]: number }>,
  id: string,
  itemWidth: number,
  gap: number = 0,
  paddingHorizontal: number = 0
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

const dataHash = (data: any[]): string => {
  const str = data.reduce((acc, item) => acc + (item.id || ""), "");
  let hash = 0;
  for (let i = 0, len = str.length; i < len; i++) {
    let chr = str.charCodeAt(i);
    hash = (hash << 5) - hash + chr;
    hash |= 0; // Convert to 32bit integer
  }
  return hash.toString();
};

let _nextDroppableId = 1;
const _getUniqueDroppableId = (): number => {
  return _nextDroppableId++;
};

// =================================================================
// CONTEXT & PROVIDER
// Internal component for Sortable, not exported.
// =================================================================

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

const SlotsContext = createContext<SlotsContextValue<any>>(
  defaultSlotsContextValue
);

const DropProvider = forwardRef<DropProviderRef, DropProviderProps>(
  (
    {
      children,
      onLayoutUpdateComplete,
      onDroppedItemsUpdate,
      onDragging,
      onDragStart,
      onDragEnd,
    }: DropProviderProps,
    ref: React.ForwardedRef<DropProviderRef>
  ): React.ReactElement => {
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
      if (onDroppedItemsUpdate) {
        onDroppedItemsUpdate(droppedItems);
      }
    }, [droppedItems, onDroppedItemsUpdate]);

    const registerDroppedItem = useCallback(
      (draggableId: string, droppableId: string, itemData: any) => {
        setDroppedItems((prev) => ({
          ...prev,
          [draggableId]: {
            droppableId,
            data: itemData,
          },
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

    const getDroppedItems = useCallback(() => {
      return droppedItems;
    }, [droppedItems]);

    const internalRequestPositionUpdate = useCallback(() => {
      const listeners = positionUpdateListenersRef.current;
      Object.values(listeners).forEach((listener) => {
        listener();
      });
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
        const capacity =
          droppableSlot.capacity !== undefined ? droppableSlot.capacity : 1;
        return droppedCount < capacity;
      },
      [droppedItems]
    );

    const handleDragStart = useCallback(
      (data: any) => {
        if (onDragStart) {
          onDragStart(data);
        }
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
        isRegistered: (id) => {
          return slotsRef.current[id] !== undefined;
        },
        getSlots: () => slotsRef.current,
        setActiveHoverSlot: (id: number | null) =>
          setActiveHoverSlotIdState(id),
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
      <SlotsContext.Provider value={contextValue as SlotsContextValue<any>}>
        {children}
      </SlotsContext.Provider>
    );
  }
);
DropProvider.displayName = "DropProvider";

// =================================================================
// HOOKS
// Internal hooks for sortable logic.
// =================================================================

function useHorizontalSortable<T>(
  options: UseHorizontalSortableOptions<T>
): UseHorizontalSortableReturn {
  const {
    id,
    initialIndex,
    positions,
    leftBound,
    itemsCount,
    itemWidth,
    containerWidth,
    gap = 0,
    paddingHorizontal = 0,
    onMove,
    onDragStart,
    onDrop,
    onDragging,
    children,
    handleComponent,
  } = options;

  if (containerWidth === undefined) {
    throw new Error(
      "containerWidth must be provided to useHorizontalSortable hook."
    );
  }

  const [isMoving, setIsMoving] = useState(false);
  const [hasHandle, setHasHandle] = useState(false);
  const movingSV = useSharedValue(false);
  const currentOverItemId = useSharedValue<string | null>(null);
  const onDraggingLastCallTimestamp = useSharedValue(0);
  const THROTTLE_INTERVAL = 50;

  const positionX = useSharedValue(0);
  const left = useSharedValue(0);
  const initialX = useSharedValue(0);

  // Context for gesture handling
  const initialItemContentX = useSharedValue(0);
  const initialFingerAbsoluteX = useSharedValue(0);
  const initialLeftBound = useSharedValue(0);

  useEffect(() => {
    runOnUI(() => {
      "worklet";
      const initialLayoutX = getItemXPosition(
        initialIndex,
        itemWidth,
        gap,
        paddingHorizontal
      );
      initialX.value = initialLayoutX;

      const currentPosition = positions.value[id];
      const currentTargetX = getItemXPosition(
        currentPosition,
        itemWidth,
        gap,
        paddingHorizontal
      );

      left.value = currentTargetX;
      positionX.value = currentTargetX;
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!children || !handleComponent) {
      setHasHandle(false);
      return;
    }
    const checkForHandle = (child: React.ReactNode): boolean => {
      if (React.isValidElement(child)) {
        if (child.type === handleComponent) {
          return true;
        }
        if (child.props && (child.props as any).children) {
          if (
            React.Children.toArray((child.props as any).children).some(
              checkForHandle
            )
          ) {
            return true;
          }
        }
      }
      return false;
    };
    setHasHandle(React.Children.toArray(children).some(checkForHandle));
  }, [children, handleComponent]);

  useAnimatedReaction(
    () => positionX.value,
    (currentX, previousX) => {
      if (currentX === null || !movingSV.value) {
        return;
      }
      if (previousX !== null && currentX === previousX) {
        return;
      }

      let newOverItemId: string | null = null;
      const currentPositionIndex = Math.round(
        (currentX - paddingHorizontal) / (itemWidth + gap)
      );

      for (const [itemIdIter, itemPosIter] of Object.entries(
        positions.value
      )) {
        if (itemPosIter === currentPositionIndex && itemIdIter !== id) {
          newOverItemId = itemIdIter;
          break;
        }
      }

      if (currentOverItemId.value !== newOverItemId) {
        currentOverItemId.value = newOverItemId;
      }
      if (onDragging) {
        const now = Date.now();
        if (now - onDraggingLastCallTimestamp.value > THROTTLE_INTERVAL) {
          runOnJS(onDragging)(id, newOverItemId, Math.round(currentX));
          onDraggingLastCallTimestamp.value = now;
        }
      }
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
    },
    [
      movingSV,
      itemWidth,
      gap,
      paddingHorizontal,
      itemsCount,
      positions,
      id,
      onDragging,
      leftBound,
      currentOverItemId,
      left,
      onDraggingLastCallTimestamp,
    ]
  );

  useAnimatedReaction(
    () => positions.value[id],
    (currentPosition, previousPosition) => {
      if (
        currentPosition !== null &&
        previousPosition !== null &&
        currentPosition !== previousPosition
      ) {
        if (!movingSV.value) {
          const newLeft = getItemXPosition(
            currentPosition,
            itemWidth,
            gap,
            paddingHorizontal
          );
          left.value = withSpring(newLeft);
          if (onMove) {
            runOnJS(onMove)(id, previousPosition, currentPosition);
          }
        }
      }
    },
    [movingSV, itemWidth, gap, paddingHorizontal]
  );

  // Create the pan gesture using the new Gesture API
  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .activateAfterLongPress(hasHandle ? 0 : 200) // Only require long press if no handle
        .onBegin(() => {
          "worklet";
          initialItemContentX.value = getItemXPosition(
            positions.value[id],
            itemWidth,
            gap,
            paddingHorizontal
          );
          initialLeftBound.value = leftBound.value;
          positionX.value = initialItemContentX.value;
          movingSV.value = true;
          runOnJS(setIsMoving)(true);
          if (onDragStart) {
            runOnJS(onDragStart)(id, positions.value[id]);
          }
        })
        .onUpdate((event) => {
          "worklet";
          if (initialFingerAbsoluteX.value === 0) {
            initialFingerAbsoluteX.value = event.absoluteX;
          }
          const fingerDxScreen = event.absoluteX - initialFingerAbsoluteX.value;
          const scrollDeltaSinceStart = leftBound.value - initialLeftBound.value;
          positionX.value =
            initialItemContentX.value + fingerDxScreen + scrollDeltaSinceStart;
        })
        .onEnd(() => {
          "worklet";
          const finishPosition = getItemXPosition(
            positions.value[id],
            itemWidth,
            gap,
            paddingHorizontal
          );
          left.value = withTiming(finishPosition);
          movingSV.value = false;
          runOnJS(setIsMoving)(false);
          if (onDrop) {
            runOnJS(onDrop)(id, positions.value[id]);
          }
          currentOverItemId.value = null;
          initialFingerAbsoluteX.value = 0;
        }),
    [
      hasHandle,
      id,
      positions,
      leftBound,
      itemWidth,
      gap,
      paddingHorizontal,
      onDragStart,
      onDrop,
      movingSV,
      positionX,
      left,
      currentOverItemId,
      initialItemContentX,
      initialFingerAbsoluteX,
      initialLeftBound,
    ]
  );

  const translateX = useDerivedValue(() => {
    "worklet";
    return left.value - initialX.value;
  });

  const animatedStyle = useAnimatedStyle(() => {
    "worklet";
    return {
      transform: [{ translateX: translateX.value }],
      width: itemWidth,
      zIndex: movingSV.value ? 1 : 0,
    };
  }, [movingSV, itemWidth]);

  return {
    animatedStyle,
    gesture: panGesture,
    isMoving,
    hasHandle,
  };
}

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
  const scrollViewRef = useAnimatedRef<ScrollView>();
  const dropProviderRef = useRef<DropProviderRef>(null!);

  const handleScroll = useAnimatedScrollHandler((event) => {
    scrollX.value = event.contentOffset.x;
  });

  const handleScrollEnd = useCallback(() => {
    let localScrollTimeout: NodeJS.Timeout | null = null;
    if (localScrollTimeout) {
      clearTimeout(localScrollTimeout);
    }
    localScrollTimeout = setTimeout(() => {
      dropProviderRef.current?.requestPositionUpdate();
    }, 50);
  }, []);

  const contentWidth = getContentWidth(
    data.length,
    itemWidth,
    gap,
    paddingHorizontal
  );

  const getItemProps = useCallback(
    (item: TData, index: number) => {
      const id = itemKeyExtractor(item, index);
      return {
        id,
        positions,
        leftBound: scrollX,
        itemsCount: data.length,
        itemWidth,
        gap,
        paddingHorizontal,
      };
    },
    [
      data.length,
      itemWidth,
      gap,
      paddingHorizontal,
      itemKeyExtractor,
      positions,
      scrollX,
    ]
  );

  return {
    positions,
    scrollX,
    scrollViewRef,
    dropProviderRef,
    handleScroll,
    handleScrollEnd,
    contentWidth,
    getItemProps,
  };
}

// =================================================================
// COMPONENTS
// =================================================================

const SortableContext = createContext<SortableContextValue | null>(null);

const SortableHandle = ({ children, style }: SortableHandleProps) => {
  const sortableContext = useContext(SortableContext);
  if (!sortableContext) {
    console.warn("SortableHandle must be used within a SortableItem component");
    return <>{children}</>;
  }
  return (
    <GestureDetector gesture={sortableContext.gesture}>
      <Animated.View style={style}>{children}</Animated.View>
    </GestureDetector>
  );
};

export function SortableItem<T>({
  id,
  positions,
  leftBound,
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
  index,
}: SortableItemProps<T> & { index: number }) {
  if (!itemWidth || !leftBound || containerWidth === undefined) {
    throw new Error(
      "itemWidth, leftBound, and containerWidth are required for SortableItem"
    );
  }

  const itemLayoutStyles = useMemo(() => {
    const styles: ViewStyle = {};
    if (gap > 0 && index < itemsCount - 1) {
      styles.marginRight = gap;
    }
    return styles;
  }, [gap, index, itemsCount]);

  const horizontalOptions: UseHorizontalSortableOptions<T> = {
    id,
    initialIndex: index,
    positions,
    leftBound: leftBound!,
    itemsCount,
    itemWidth: itemWidth!,
    gap,
    paddingHorizontal,
    containerWidth,
    onMove,
    onDragStart,
    onDrop,
    onDragging,
    children,
    handleComponent: SortableHandle,
  };

  const {
    animatedStyle: horizontalAnimatedStyle,
    gesture: horizontalGesture,
    hasHandle: horizontalHasHandle,
  } = useHorizontalSortable<T>(horizontalOptions);

  const combinedAnimatedStyle = [
    horizontalAnimatedStyle,
    itemLayoutStyles,
    customAnimatedStyle,
  ];

  const contextValue: SortableContextValue = {
    gesture: horizontalGesture,
  };

  const content = (
    <Animated.View style={combinedAnimatedStyle}>
      <SortableContext.Provider value={contextValue}>
        <Animated.View style={style}>{children}</Animated.View>
      </SortableContext.Provider>
    </Animated.View>
  );

  if (horizontalHasHandle) {
    return content;
  } else {
    return (
      <GestureDetector gesture={horizontalGesture}>
        {content}
      </GestureDetector>
    );
  }
}
SortableItem.Handle = SortableHandle;

// =================================================================
// MAIN COMPONENT & EXPORT
// =================================================================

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
}: SortableProps<TData>) {
  if (!itemWidth) {
    throw new Error("itemWidth is required for Sortable component");
  }
  const [containerWidth, setContainerWidth] = useState(0);

  const horizontalOptions: UseHorizontalSortableListOptions<TData> = {
    data,
    itemWidth: itemWidth!,
    gap,
    paddingHorizontal,
    itemKeyExtractor,
  };
  const {
    scrollViewRef,
    dropProviderRef,
    handleScroll,
    handleScrollEnd,
    contentWidth,
    getItemProps,
  } = useHorizontalSortableList<TData>(horizontalOptions);

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width } = event.nativeEvent.layout;
    if (width > 0 && width !== containerWidth) {
      setContainerWidth(width);
    }
  };

  return (
    <GestureHandlerRootView style={styles.flex}>
      <DropProvider ref={dropProviderRef}>
        <AnimatedScrollView
          ref={scrollViewRef}
          onLayout={handleLayout}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          horizontal={true}
          style={[styles.scrollView, style]}
          contentContainerStyle={[
            {
              width: contentWidth,
              flexDirection: "row",
              alignItems: "flex-start",
            },
            contentContainerStyle,
          ]}
          onScrollEndDrag={handleScrollEnd}
          onMomentumScrollEnd={handleScrollEnd}
          showsHorizontalScrollIndicator={false}
        >
          {containerWidth > 0 &&
            data.map((item, index) => {
              const itemProps = getItemProps(item, index);
              const sortableItemProps: SortableRenderItemProps<TData> = {
                item,
                index,
                containerWidth,
                ...itemProps,
              };
              return (
                <React.Fragment key={itemKeyExtractor(item, index)}>
                  {renderItem(sortableItemProps)}
                </React.Fragment>
              );
            })}
        </AnimatedScrollView>
      </DropProvider>
    </GestureHandlerRootView>
  );
}

export const Sortable = memo(
  ({ data, renderItem, ...props }: SortableProps<any>) => {
    const dataHashKey = dataHash(data);
    return (
      <SortableComponent
        data={data}
        renderItem={renderItem}
        {...props}
        key={dataHashKey}
      />
    );
  }
);

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
    position: "relative",
    backgroundColor: "white",
  },
});