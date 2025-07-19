import { View, Text, TouchableOpacity } from "react-native";
import React, { useEffect, useState } from "react";
import { Image } from "expo-image";
import { RsvpItem, GathrPostData } from "@/utils/interfaces";
import { useRouter } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { GlobalData } from "@/utils/globalData";
import { FormResponseHandler, updatePoints } from "@/utils/api/org";
import { formatDateRangeLocal, formatPercentage } from "@/utils/helpers";
import { summaryBarColors } from "@/utils/constants";
import { BarChartItem } from "./barChartItem";
import { VideoCreatorThumbnailCache } from "@/utils/cache";

const SemesterSummaryItem: React.FC<{ postData: { gathrPostData: GathrPostData, rsvpItem: RsvpItem }; isPointMode: boolean }> = ({ postData, isPointMode }) => {

  const [points, setPoints] = useState(postData.rsvpItem.points);
  const [isSaveButtonDisabled, setIsSaveButtonDisabled] = useState(false);
  const [thumbUrl, setThumbUrl] = useState(postData.gathrPostData.mediaUrls[0])

  const router = useRouter();
  const isFocused = useIsFocused();
  useEffect(() => {
    if (!isFocused) return;
    GlobalData.gathrSummaryPostData = null;
  }, [isFocused]);

  useEffect(() => {
    if (thumbUrl.includes("video_")) {
      VideoCreatorThumbnailCache.getThumbnail(thumbUrl).then((thumb) => {
        setThumbUrl(thumb.uri);
      });
    }
  });

  const handler = FormResponseHandler.getHandlerFromRsvpCache(postData.rsvpItem);

  const metrics = [
    formatPercentage((handler.memberPresent + handler.guestPresent) / (handler.memberPresent + handler.guestPresent + handler.memberAbsent + handler.guestAbsent)),
    formatPercentage(handler.memberPresent / (handler.memberPresent + handler.memberAbsent)),
    formatPercentage(handler.memberPresent / (handler.memberPresent + handler.guestPresent)),
  ];

  return (
    <TouchableOpacity className="m-2 flex-row" onPress={() => {
      GlobalData.gathrSummaryPostData = postData;
      router.push("summaryIndividual");
    }}>
      <Image
        className="rounded mr-2"
        source={thumbUrl}
        style={{width: 120, height: 120}}
      />
      <View className="flex-1">
        <Text className="text-appPrimary font-semibold">{postData.gathrPostData.title}</Text>
        <Text className="text-appSecondary text-xs mb-1">{formatDateRangeLocal(postData.gathrPostData.startDate, postData.gathrPostData.endDate)}</Text>
        {isPointMode ?
          <View className="flex-1 gap-1">
            <Text className="text-appSecondary text-xs mb-[-2] font-bold">Points awarded:</Text>
            <View className="flex-row h-10 gap-1 mr-auto">
              <TouchableOpacity className="rounded bg-appBackground2 w-10 items-center justify-center" onPress={() => {
                setPoints((curr) => Math.max(0, curr - 1));
              }}>
                <Text className="text-appPrimary font-bold text-2xl">-</Text>
              </TouchableOpacity>
              <View className="w-10 items-center justify-center">
                <Text className="text-appPrimary font-bold text-2xl">{points}</Text>
              </View>
              <TouchableOpacity className="rounded bg-appBackground2 w-10 items-center justify-center" onPress={() => {
                setPoints((curr) => Math.min(100, curr + 1));
              }}>
                <Text className="text-appPrimary font-bold text-2xl">+</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity disabled={isSaveButtonDisabled} className={`rounded bg-appForeground items-center justify-center flex-grow w-32 ${isSaveButtonDisabled ? "opacity-70" : ""}`} onPress={() => {
              setIsSaveButtonDisabled(true);
              updatePoints(postData.gathrPostData.docId, points).then(() => {
                handler.updatePoints(points);
                setIsSaveButtonDisabled(false);
              });
            }}>
              <Text className="text-appPrimary">Save</Text>
            </TouchableOpacity>
          </View> :
          <View className="flex-1 gap-1">
            {metrics.map((metric, idx) => <BarChartItem key={idx} color={summaryBarColors[idx]} fillPercentStr={metric} />)}
          </View>
        }
      </View>
    </TouchableOpacity>
  );
};

export default SemesterSummaryItem;