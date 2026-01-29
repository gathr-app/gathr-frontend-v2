import { View, Text, TextInput, ScrollView, Alert, Keyboard, Platform, TouchableOpacity } from "react-native";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Image } from "expo-image";
import { MaterialIcons } from "@expo/vector-icons";
import DateTimePicker, { DateTimePickerEvent, DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import PossiblyDisabledButton from "../buttons/PossiblyDisabledButton";
import { TagsPill } from "@/components/interestsPill";
import { appConstants, tags } from "@/utils/constants";
import { useRouter } from "expo-router";
import { GathrPostOccurrence, MediaUploadItem, MediaUrlItem } from "@/utils/interfaces";
import { useGlobalContext } from "@/app/_layout";
import { GlobalData } from "@/utils/globalData";
import { RsvpCache } from "@/utils/cache";
import { createOrUpdatePost, sendGenericPushMessage } from "@/utils/api/feed";
import * as Haptics from "expo-haptics";
import * as Crypto from "expo-crypto";
import * as ImagePicker from "expo-image-picker";
import { askAndRedirectIfDeclined, debounce, EventEmitHandler, formatDateRangeLocal, handleError, LINK_REGEX, showAlert, showTutorialMessage } from "@/utils/helpers";
import { FileUploadManager, propagatePostUpdate } from "@/utils/api/org";
import { BottomSheetSelectorProps, BottomSheetSelectionItem, useBottomSheetHelper } from "@/components/bottomSheet";
import ProgressRing from "../progressRing";
import { Sortable, SortableRenderItemProps } from "@/components/sortable";
import { CreatorPreviewImageOrVideo } from "../dynamicImage";
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withTiming,
  Easing,
} from "react-native-reanimated";
import SegmentedControl from "@react-native-segmented-control/segmented-control";
import { scheduleOnRN } from "react-native-worklets";
import colors from "@/colors";
import { LinearGradient } from "expo-linear-gradient";

const MEDIA_ITEM_SIZE = 70;

const formatDateTime = (date: Date | number) => {
  const userTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const dateFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: userTimeZone,
    year: "numeric",
    month: "long",
    day: "numeric"
  });
  const timeFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: userTimeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  });
  return {
    formattedDateStr: dateFormatter.format(date),
    formattedTimeStr: timeFormatter.format(date)
  };
};

const HorizontalImageSelector: React.FC<{
  mediaItems: MediaUploadItem[],
  setMediaItems: React.Dispatch<React.SetStateAction<MediaUploadItem[]>>,
  showBottomSheetSelector: (props: BottomSheetSelectorProps) => Promise<{ title: string, idx: number } | null>,
  uploadSelectedFiles: () => Promise<void>
  onPreviewSelect: (idx: number) => void
}> = ({ mediaItems, setMediaItems, showBottomSheetSelector, uploadSelectedFiles, onPreviewSelect }) => {

  const renderItem = useCallback(
  (renderProps: SortableRenderItemProps<MediaUploadItem & { id: string }>) => {
    const {
      item,
      index,
      id,
      positions,
      leftBound,
      itemsCount,
      itemWidth,
      gap,
      paddingHorizontal,
      //containerWidth,
      autoScrollDirection,
      initialIndex,
    } = renderProps;
    return (
      <Sortable.Item
      initialIndex={initialIndex}
        //index={index}
        data={item}
        id={id}
        key={id}
        positions={positions}
        leftBound={leftBound}
        itemsCount={itemsCount}
        itemWidth={itemWidth}
        gap={gap}
        paddingHorizontal={paddingHorizontal}
        autoScrollDirection={autoScrollDirection}
        //containerWidth={containerWidth}
        onMove={(_, from, to) => {
          const [movedUuid] = FileUploadManager._uuidOrder.splice(from, 1);
          FileUploadManager._uuidOrder.splice(to, 0, movedUuid);
          EventEmitHandler.emit("createPostReorderOrDelete");
        }}
      >
        <TouchableOpacity style={{ width: MEDIA_ITEM_SIZE, height: MEDIA_ITEM_SIZE }} onPress={() => {
          const runAsync = async () => {
            const items: BottomSheetSelectionItem[] = [
              { icon: "photo", title: "Preview" },
            ];
            if (item.uploadStatus === "error") {
              items.push({ icon: "refresh", title: "Retry Uploads" });
            }
            if (FileUploadManager.selectedMedia.length > 1) {
              items.push({ icon: "close", title: "Remove" });
            }
            const sheetSelection = await showBottomSheetSelector({ items });
            if (sheetSelection === null) { return; }
            if (sheetSelection.title === "Retry Uploads") {
              await uploadSelectedFiles();
              setMediaItems([...FileUploadManager.selectedMedia]);
            } else if (sheetSelection.title === "Remove") {
              const idx = FileUploadManager.selectedMedia.findIndex((item_) => item_._uuid === item._uuid);
              FileUploadManager.removeMediaItem(idx);
              EventEmitHandler.emit("createPostReorderOrDelete");
              setMediaItems([...FileUploadManager.selectedMedia]);
            } else if (sheetSelection.title === "Preview") {
              const idx = FileUploadManager.selectedMedia.findIndex((item_) => item_._uuid === item._uuid);
              onPreviewSelect(idx);
            }
          };
          runAsync();
        }}>
          <Image
            className={`rounded-md ${item.uploadStatus !== "completed" ? "opacity-70" : ""}`}
            source={{
              uri: item.renderUri,
            }}
            style={{ width: MEDIA_ITEM_SIZE, height: MEDIA_ITEM_SIZE }}
            transition={200}
          />
          {
            item.uploadStatus === "uploading" &&
            <View className="absolute" style={{ width: MEDIA_ITEM_SIZE, height: MEDIA_ITEM_SIZE }}>
              <ProgressRing progress={item.uploadPercentage} />
            </View>
          }
          {
            item.uploadStatus === "error" &&
            <View className="absolute" style={{ width: MEDIA_ITEM_SIZE, height: MEDIA_ITEM_SIZE }}>
              <MaterialIcons
                className="m-auto"
                name="error"
                color={colors.appPrimary}
                size={30}
              />
            </View>
          }
        </TouchableOpacity>
      </Sortable.Item>
    )
  }, [mediaItems]);

  const sortedData = FileUploadManager.getMediaItemsAfterSorting().map((item) => ({ ...item, id: item._uuid }));
  return (
    <Sortable
      data={sortedData}
      renderItem={renderItem}
      itemWidth={MEDIA_ITEM_SIZE}
      gap={12}
      style={{ backgroundColor: colors.appBackground }}
    />
  )
}

const MemoizedHorizontalImageSelector = React.memo(HorizontalImageSelector);

const DateTimePickerView: React.FC<{
  value: Date,
  onChange: (event: DateTimePickerEvent, date: Date | undefined) => void,
  minimumDate?: Date
}> = ({ value, onChange, minimumDate }) => {
  if (Platform.OS === "ios") {
    return (
      <DateTimePicker
        value={value}
        onChange={onChange}
        mode="datetime"
        accentColor={colors.appForeground}
        themeVariant="dark"
        onTouchStart={() => { Keyboard.dismiss(); }}
        minimumDate={minimumDate}
      />
    );
  }
  const { formattedDateStr, formattedTimeStr } = formatDateTime(value);
  return (
    <View className="flex-row gap-1">
      <TouchableOpacity className="bg-appBackground2 rounded-lg px-2 py-1" onPress={() => DateTimePickerAndroid.open({
        value: value,
        mode: "date",
        onChange: onChange,
        minimumDate: minimumDate,
      })}>
        <Text className="text-appPrimary">{formattedDateStr}</Text>
      </TouchableOpacity>
      <TouchableOpacity className="bg-appBackground2 rounded-lg px-2 py-1" onPress={() => DateTimePickerAndroid.open({
        value: value,
        mode: "time",
        onChange: onChange,
      })}>
        <Text className="text-appPrimary">{formattedTimeStr}</Text>
      </TouchableOpacity>
    </View>
  );
};

const CreateUpdatePost: React.FC<{ textInputsDisabled: boolean, setIsPreviewingMedia: React.Dispatch<React.SetStateAction<boolean>> }> = ({ textInputsDisabled, setIsPreviewingMedia }) => {

  const postData = GlobalData.postData!;
  const { igPostData, gathrPostData } = postData;
  let mediaId: string, caption: string | null, mediaUrls: MediaUrlItem[] | null, permalink: string;
  if (gathrPostData !== null) {
    mediaId = gathrPostData.mediaId;
    caption = gathrPostData.description;
    mediaUrls = gathrPostData.mediaUrls;
    permalink = gathrPostData.permalink;
  } else if (igPostData !== null) {
    mediaId = `instagram_${igPostData.igMediaId}`;
    caption = igPostData.igCaption;
    mediaUrls = igPostData.igMediaUrls;
    permalink = igPostData.igPermalink;
  } else {
    mediaId = `manual_${Crypto.randomUUID()}`;
    caption = null;
    mediaUrls = null;
    permalink = "manual";
  }
  const isCreating = gathrPostData === null;

  const now = useRef(new Date()).current;
  const hasChangedDate = useRef(!isCreating);

  const { navigationDismissDisabled, setNavigationDismissDisabled, user } = useGlobalContext();
  const orgId = user.orgId!;
  const router = useRouter();
  const [imgPreviewIdx, setImgPreviewIdx] = useState<number | null>(null);
  const [selectedMedia, setSelectedMedia] = useState<MediaUploadItem[]>([]);
  const isMediaUploadingOrIdle = useMemo(() => selectedMedia.some((item) => item.uploadStatus === "uploading" || item.uploadStatus === "idle"), [selectedMedia]);
  const [fileUploadReady, setFileUploadReady] = useState(false);
  const [eventTitle, setEventTitle] = useState(gathrPostData?.title ?? "");
  const [location, setLocation] = useState(gathrPostData?.location ?? "");
  const [description, setDescription] = useState(caption ?? "");
  const [updateMessage, setUpdateMessage] = useState("");
  const [genericPushMessage, setGenericPushMessage] = useState("");
  const [startDate, setStartDate] = useState(gathrPostData?.startDate ? new Date(gathrPostData.startDate) : new Date());
  const [endDate, setEndDate] = useState(gathrPostData?.endDate ? new Date(gathrPostData.endDate) : new Date());
  const [occurrences, setOccurrences] = useState<GathrPostOccurrence[]>(() => {
    if (gathrPostData?.occurrences && gathrPostData.occurrences.length > 0) {
      return gathrPostData.occurrences;
    }
    return [{ occurrenceId: 0, startDate: startDate.getTime(), endDate: endDate.getTime(), location: location }];
  });
  const hasMultipleOccurrences = occurrences.length > 1;
  const [tagSelectionState, setTagSelectionState] = useState<boolean[]>(() => {
    if (gathrPostData?.tags) {
      const selectedTagSet = new Set(gathrPostData.tags);
      return tags.map((tag) => selectedTagSet.has(tag[0]));
    }
    return Array(tags.length).fill(false);
  });
  const [postDetailsChanged, setPostDetailsChanged] = useState(false);
  const [detectedLinks, setDetectedLinks] = useState([...description.matchAll(LINK_REGEX)].length);
  const handleLinkDetection = useCallback(debounce((text: string) => {
    setDetectedLinks([...text.matchAll(LINK_REGEX)].length)
  }, 500), []);
  const [segmentedControlIdx, setSegmentedControlIdx] = useState(0);
  const { showBottomSheetSelector, BottomSheetComponent } = useBottomSheetHelper();

  const previewImgScale = useSharedValue(0.5);
  const previewImgOpacity = useSharedValue(0);
  const previewImgAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: previewImgScale.value }],
    opacity: previewImgOpacity.value,
  }));
  const previewBackgroundAnimatedStyle = useAnimatedStyle(() => ({
    opacity: previewImgOpacity.value,
  }));
  const openImgPreview = useCallback((idx: number) => {
    setIsPreviewingMedia(true);
    setImgPreviewIdx(idx);
  }, []);
  const closeImgPreview = () => {
    previewImgScale.value = withTiming(0.5, { 
      duration: 120,
      easing: Easing.in(Easing.cubic)
    });
    previewImgOpacity.value = withTiming(0, { 
      duration: 120,
      easing: Easing.in(Easing.cubic)
    }, () => {
      scheduleOnRN(setImgPreviewIdx, null);
      scheduleOnRN(setIsPreviewingMedia, false);
    });
  };
  useEffect(() => {
    if (imgPreviewIdx !== null) {
      previewImgScale.value = withTiming(1, { 
        duration: 180,
        easing: Easing.out(Easing.ease)
      });
      previewImgOpacity.value = withTiming(1, { 
        duration: 150,
      });
    }
  }, [imgPreviewIdx]);

  useEffect(() => {
    const minEndDate = new Date(startDate.getTime() + 15 * 60 * 1000);
    if (endDate < minEndDate) {
      setEndDate(minEndDate);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    if (mediaUrls) {
      FileUploadManager.presetMediaItems(mediaUrls, !isCreating);
      setSelectedMedia(FileUploadManager.selectedMedia);
      if (isCreating) {
        if (FileUploadManager.selectedMedia.length > 1) {
          showTutorialMessage("createPostDragToReorder", "Long-press and drag media to reorder!");
        }
        uploadSelectedFiles();
      } else {
        setFileUploadReady(true);
      }
    } else {
      FileUploadManager.reset();
      setSelectedMedia([]);
    }
  }, []);

  useEffect(() => {
    if (!isCreating) {
      const unsub = EventEmitHandler.on("createPostReorderOrDelete", () => { setPostDetailsChanged(true); });
      return unsub;
    }
  }, []);

  // Sync single occurrence with startDate/endDate/location
  useEffect(() => {
    if (!hasMultipleOccurrences) {
      setOccurrences([{
        occurrenceId: occurrences[0]?.occurrenceId ?? 0,
        startDate: startDate.getTime(),
        endDate: endDate.getTime(),
        location: location,
      }]);
    }
  }, [startDate, endDate, location, hasMultipleOccurrences]);

  const openOccurrenceSelector = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    GlobalData.occurrenceSelectorData = {
      occurrences: occurrences,
      emphasisStartDate: !isCreating ? gathrPostData.startDate : null,
      onSave: (newOccurrences) => {
        setOccurrences(newOccurrences);
        setPostDetailsChanged(true);
        // Update startDate, endDate, and location to match the first occurrence
        if (newOccurrences.length > 0) {
          const firstOccurrence = newOccurrences[0];
          setStartDate(new Date(firstOccurrence.startDate));
          setEndDate(new Date(firstOccurrence.endDate));
          setLocation(firstOccurrence.location);
        }
      },
    };
    router.push("/(modals)/occurrenceSelector");
  };

  const setDate = (setDateState: React.Dispatch<React.SetStateAction<Date>>, event: DateTimePickerEvent, date: Date | undefined) => {
    if (date !== undefined) {
      setDateState(date);
    }
  };

  const uploadSelectedFiles = useCallback(async () => {
    setFileUploadReady(false);
    await FileUploadManager.startUploadMediaJob(orgId, {
      onEachUpdate: () => { setSelectedMedia([...FileUploadManager.selectedMedia]); }
    });
    if (FileUploadManager.isUploadReady()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setFileUploadReady(true);
      setPostDetailsChanged(true);
    }
  }, []);

  const isTitleOrLocationBlank = eventTitle.trim().length === 0 || (
    hasMultipleOccurrences
      ? occurrences.some(occ => occ.location.trim().length === 0)
      : location.trim().length === 0
  );
  const locationTimeNotChanged = !isCreating && !hasMultipleOccurrences && (
    startDate.getTime() === gathrPostData.startDate &&
    endDate.getTime() === gathrPostData.endDate &&
    location === gathrPostData.location
  );
  
  return (
    <>
      <ScrollView showsVerticalScrollIndicator={false}>
        {isCreating ?
          <View className="mb-2" /> :
          <View pointerEvents={navigationDismissDisabled ? "none" : "auto"} className="px-4 mt-2 mb-4">
            <SegmentedControl
              values={["Edit Post", "Update Event", "Send Message"]}
              selectedIndex={segmentedControlIdx}
              onChange={(e) => { setSegmentedControlIdx(e.nativeEvent.selectedSegmentIndex); }}
            />
          </View>
        }
        {(isCreating || segmentedControlIdx === 0) &&
          <>
            <View className="px-4 mb-4 flex-row relative">
              {igPostData === null && (gathrPostData === null || gathrPostData?.mediaId.slice(0, 7) === "manual_") ?
                <TouchableOpacity disabled={isMediaUploadingOrIdle} style={{ width: MEDIA_ITEM_SIZE, height: MEDIA_ITEM_SIZE }} onPress={() => {
                  const runAsync = async () => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    const permissions = await ImagePicker.requestMediaLibraryPermissionsAsync();
                    if (!permissions.granted) {
                      await askAndRedirectIfDeclined("Gathr needs access to your Media Library in order to add photos and videos. Please grant access in Settings.")
                      return;
                    }
                    const pickerResult = await ImagePicker.launchImageLibraryAsync({
                      allowsMultipleSelection: true,
                      quality: 0,
                      mediaTypes: ["images", "videos"],
                      videoQuality: ImagePicker.UIImagePickerControllerQualityType.Low,
                    });
                    const assets = pickerResult.assets;
                    if (assets === null || assets.length === 0) { return; }
                    for (const asset of assets) {
                      if (asset.type === "image") {
                        if (asset.fileSize! > appConstants.IMAGE_UPLOAD_MAX_MB * 1024 * 1024) {
                          handleError(`Cannot upload images larger than ${appConstants.IMAGE_UPLOAD_MAX_MB} MB!`);
                          continue;
                        }
                      } else if (asset.type === "video") {
                        if (asset.fileSize! > appConstants.VIDEO_UPLOAD_MAX_MB * 1024 * 1024) {
                          if (asset.uri.toLowerCase().endsWith("mov")) {
                            handleError(`Cannot upload videos larger than ${appConstants.VIDEO_UPLOAD_MAX_MB} MB! Try converting your file to MP4.`);
                            continue;
                          } else {
                            handleError(`Cannot upload videos larger than ${appConstants.VIDEO_UPLOAD_MAX_MB} MB!`);
                            continue;
                          }
                        }
                      }
                      const isWithinLimit = await FileUploadManager.addMediaItem(asset.uri, asset.type as "image" | "video");
                      if (!isWithinLimit) {
                        handleError(`You can only upload up to ${FileUploadManager.MAX_MEDIA_COUNT} media items!`);
                        break;
                      }
                    }
                    setSelectedMedia([...FileUploadManager.selectedMedia]);
                    await uploadSelectedFiles();
                    setSelectedMedia([...FileUploadManager.selectedMedia]);
                  }
                  runAsync();
                }} className="rounded-md bg-appForeground p-4 justify-center items-center mr-3">
                  <MaterialIcons
                    name="add-photo-alternate"
                    color={colors.appPrimary}
                    size={30}
                  />
                </TouchableOpacity> :
                <View style={{ width: 0, height: MEDIA_ITEM_SIZE }} />
              }
                <MemoizedHorizontalImageSelector
                  mediaItems={selectedMedia}
                  setMediaItems={setSelectedMedia}
                  showBottomSheetSelector={showBottomSheetSelector}
                  uploadSelectedFiles={uploadSelectedFiles}
                  onPreviewSelect={openImgPreview}
                />
              <LinearGradient
                colors={[colors.appBackground + "00", colors.appBackground]}
                start={[0, 0]}
                end={[1, 0]}
                style={{position: "absolute", right: 0, top: 0, height: "100%", width: 32, marginRight: 16}}
                pointerEvents="none"
              />
            </View>

            <View className="flex-row items-center justify-between px-4 mb-3">
              <Text className="text-appPrimary text-xl font-bold mr-3">Event Title:</Text>
              <View className="flex-1">
                <TextInput
                  className="bg-appBackground2 rounded text-appPrimary justify-center px-2 py-2 android:py-1"
                  placeholder="GBM #1"
                  value={eventTitle}
                  onChangeText={(text) => {
                    setEventTitle(text);
                    setPostDetailsChanged(true);
                  }}
                  maxLength={100}
                  placeholderTextColor={colors.appSecondary}
                  editable={!textInputsDisabled}
                />
              </View>
            </View>

            <View className="px-4 mb-4">
              <View className="flex-row flex-1 items-baseline justify-between">
                <Text className="text-appPrimary font-semibold text-lg mb-1">Description:</Text>
                {detectedLinks > 0 &&
                  <Text className="text-appForeground italic">{`${detectedLinks} link${detectedLinks === 1 ? "" : "s"}`}</Text>
                }
              </View>
              <TextInput
                multiline
                className="bg-appBackground2 rounded text-appPrimary justify-center p-2 h-24"
                placeholder="We're excited to announce our first GBM of the semester..."
                value={description}
                onChangeText={(text) => {
                  setDescription(text);
                  setPostDetailsChanged(true);
                  handleLinkDetection(text);
                }}
                onFocus={() => {
                  showTutorialMessage("createPostInformLinks", "Links in your description are automatically detected and made clickable!");
                }}
                maxLength={2500}
                placeholderTextColor={colors.appSecondary}
                editable={!textInputsDisabled}
                textAlign="left"
                textAlignVertical="top"
              />
            </View>
          </>
        }
        {(isCreating || segmentedControlIdx === 1) &&
          <>
            {!hasMultipleOccurrences && (
              <>
                <View className="flex-row items-center justify-between px-4 mb-2">
                  <Text className="text-appPrimary font-semibold text-lg">Start Date:</Text>
                  <DateTimePickerView
                    value={startDate}
                    onChange={(event, date) => {
                      hasChangedDate.current = true;
                      setDate(setStartDate, event, date);
                    }}
                  />
                </View>
                <View className="flex-row items-center justify-between px-4 mb-4">
                  <Text className="text-appPrimary font-semibold text-lg">End Date:</Text>
                  <DateTimePickerView
                    value={endDate}
                    onChange={(event, date) => {
                      hasChangedDate.current = true;
                      setDate(setEndDate, event, date);
                    }}
                    minimumDate={startDate}
                  />
                </View>

                <View className="flex-row items-center justify-between px-4 mb-3">
                  <Text className="text-appPrimary font-semibold text-lg mr-3">Location:</Text>
                  <View className="flex-1">
                    <TextInput
                      className="bg-appBackground2 rounded text-appPrimary justify-center px-2 py-2 android:py-1"
                      placeholder="Reitz G123"
                      value={location}
                      onChangeText={setLocation}
                      maxLength={200}
                      placeholderTextColor={colors.appSecondary}
                      editable={!textInputsDisabled}
                    />
                  </View>
                </View>
              </>
            )}

            <View className="px-4 mb-3">
              <View className="flex-row items-center justify-between">
                <Text className="text-appSecondary">
                  {hasMultipleOccurrences ? `Occurs ${occurrences.length} times` : "Does not repeat"}
                </Text>
                <TouchableOpacity
                  className="flex-row items-center bg-appBackground2 px-3 py-2 rounded-md"
                  onPress={openOccurrenceSelector}
                >
                  <MaterialIcons name="tune" color={colors.appPrimary} size={18} />
                  <Text className="text-appPrimary ml-1">Configure</Text>
                </TouchableOpacity>
              </View>
              {hasMultipleOccurrences && (
                <View className="mt-2">
                  {[...occurrences].sort((a, b) => a.startDate - b.startDate).map((occ, idx) => (
                    <View key={occ.occurrenceId} className="mb-1">
                      <Text className="text-appSecondary text-sm">
                        {formatDateRangeLocal(occ.startDate, occ.endDate)}
                      </Text>
                      <Text className="text-appSecondary/70 text-xs">{occ.location}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </>
        }
        {!isCreating && segmentedControlIdx === 1 &&
          <View className="px-4 mb-3">
            <Text className="text-appPrimary font-semibold text-lg mb-1">Update Message:</Text>
            <TextInput
              multiline
              className="bg-appBackground2 rounded text-appPrimary px-2 py-2 android:py-1 h-24"
              placeholder="Event postponed to tomorrow..."
              value={updateMessage}
              onChangeText={setUpdateMessage}
              maxLength={1000}
              placeholderTextColor={colors.appSecondary}
              editable={!textInputsDisabled}
              textAlign="left"
              textAlignVertical="top"
            />
          </View>
        }
        {(isCreating || segmentedControlIdx === 0) &&
          <View className="px-4 flex-1 mb-2">
            <Text className="text-appPrimary font-semibold text-lg">Interests:</Text>
            <View className="flex-row flex-wrap">
              {tags.map((tag, idx) => <TagsPill key={idx} idx={idx} isSelected={tagSelectionState[idx]} text={tag[0]} icon={tag[1]} setSelection={setTagSelectionState} onPress={() => { setPostDetailsChanged(true); }} />)}
            </View>
          </View>
        }
        {segmentedControlIdx === 2 &&
          <View className="px-4 mb-3">
            <Text className="text-appPrimary font-semibold text-lg mb-1">Message:</Text>
            <TextInput
              multiline
              className="bg-appBackground2 rounded text-appPrimary px-2 py-2 android:py-1 h-24"
              placeholder="Just a quick reminder! Be sure to..."
              value={genericPushMessage}
              onChangeText={setGenericPushMessage}
              maxLength={1000}
              placeholderTextColor={colors.appSecondary}
              editable={!textInputsDisabled}
              textAlign="left"
              textAlignVertical="top"
            />
          </View>
        }
        {(segmentedControlIdx === 1 || segmentedControlIdx === 2) &&
          <Text className="text-appSecondary/70 italic text-sm mx-4">All users who RSVP'd or follow your organization will be notified.</Text>
        }
      </ScrollView>
      <View className="w-full">
        <PossiblyDisabledButton
          isDanger={false}
          disabled={
            isTitleOrLocationBlank || navigationDismissDisabled || (isCreating && !fileUploadReady) || (!isCreating && (
              (segmentedControlIdx === 0 && !postDetailsChanged) ||
              (segmentedControlIdx === 1 && locationTimeNotChanged) ||
              (segmentedControlIdx === 2 && genericPushMessage.trim() === "")
            ))
          }
          text={
            isCreating ? "Post" :
            segmentedControlIdx === 0 ? "Save" :
            segmentedControlIdx === 1 ? "Update Event" : "Send Message"
          }
          action={async () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
            if (segmentedControlIdx === 2) {
              await sendGenericPushMessage(gathrPostData!.docId, genericPushMessage);
              showAlert("Message sent!");
              router.dismissAll();
              return;
            }
            if (startDate < now) {
              Alert.alert("Invalid Start Date", "Start Date cannot be in the past.",
                [{ text: "Got It", style: "cancel" }],
                { cancelable: true }
              );
              return;
            }
            const selectedTags = tags.filter((_, idx) => tagSelectionState[idx]).map((t) => t[0]);
            if (selectedTags.length > 5) {
              Alert.alert("Whoa, slow down there...", "At most 5 interests can be chosen.",
                [{ text: "Got It", style: "cancel" }],
                { cancelable: true }
              );
              return;
            }
            if (description.toLowerCase().includes("link in bio")) {
              const linkInBioProceed = await new Promise((resolve) => {
                Alert.alert("You can add links!", "We noticed you have the text 'Link in bio' in your description. Are you sure you want to proceed? You can add clickable links directly to your description.", [
                  { text: "Go Back", style: "cancel", onPress: () => { resolve(false); } },
                  { text: "Proceed", style: "destructive", onPress: () => { resolve(true); } }
                ]);
              });
              if (!linkInBioProceed) return;
            }
            if (!hasChangedDate.current && !hasMultipleOccurrences) {
              const proceed = await new Promise((resolve) => {
                Alert.alert("Dates not changed", "It looks like you haven't changed the start or end date. Are you sure you want to proceed?", [
                  { text: "Cancel", style: "cancel", onPress: () => { resolve(false); } },
                  { text: "Proceed", style: "destructive", onPress: () => { resolve(true); } }
                ]);
              });
              if (!proceed) return;
            }
            setNavigationDismissDisabled(true);
            const createUpdateResult = await createOrUpdatePost(isCreating ? "create" : "update", mediaId, eventTitle, description === "" ? null : description, FileUploadManager.getUploadFileNames(), startDate.getTime(), endDate.getTime(), location, selectedTags, permalink, updateMessage);
            if (createUpdateResult === null) return;
            propagatePostUpdate(isCreating ? "create" : "update", "mediaId", mediaId, {
              gathrPostData: {
                orgId: orgId,
                mediaId: mediaId,
                title: eventTitle,
                description: description,
                mediaUrls: createUpdateResult.mediaUrls,
                startDate: startDate.getTime(),
                endDate: endDate.getTime(),
                location: location,
                occurrences: occurrences,
                tags: selectedTags,
                permalink: permalink,
                docId: createUpdateResult.docId,
              },
              rsvpMappings: await RsvpCache.getFullRsvpMappings(createUpdateResult.docId, true),
            });
            if (isCreating) {
              GlobalData.writePostFlag = "create";
            } else if (segmentedControlIdx === 1 || segmentedControlIdx === 0) {
              GlobalData.writePostFlag = "update";
            }
            setNavigationDismissDisabled(false);
            router.dismissAll();
          }}
        />
      </View>
      <BottomSheetComponent />
      {imgPreviewIdx !== null &&
        <>
          <Animated.View className="w-full h-full absolute justify-center bg-appBackground" style={previewBackgroundAnimatedStyle} />
          <Animated.View
            className="w-full h-full absolute justify-center"
            style={previewImgAnimatedStyle}
          >
            <CreatorPreviewImageOrVideo
              mediaUrl={selectedMedia[imgPreviewIdx].uri}
              imgWidth={selectedMedia[imgPreviewIdx].width}
              imgHeight={selectedMedia[imgPreviewIdx].height}
              isImage={selectedMedia[imgPreviewIdx].type === "image"}
              onDismiss={() => {
                closeImgPreview();
              }}
            />
          </Animated.View>
        </>
      }
    </>
  )
}

export default CreateUpdatePost;