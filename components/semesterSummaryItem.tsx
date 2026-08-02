import { View, Text, TouchableOpacity } from "react-native";
import React, { useEffect, useState } from "react";
import { Image } from "expo-image";
import { RsvpMapping, GathrPostData } from "@/utils/interfaces";
import { useRouter } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { GlobalData } from "@/utils/globalData";
import { AttendanceAnalyticsHandler, updatePoints } from "@/utils/api/org";
import { formatDateRangeLocal, formatPercentage } from "@/utils/helpers";
import { summaryBarColors } from "@/utils/constants";
import { BarChartItem } from "./barChartItem";

const SemesterSummaryItem: React.FC<{ postData: { gathrPostData: GathrPostData, rsvpMappings: RsvpMapping[] }; isPointMode: boolean }> = ({ postData, isPointMode }) => {

  const [points, setPoints] = useState(0); // TODO: points
  const [isSaveButtonDisabled, setIsSaveButtonDisabled] = useState(false);

  const router = useRouter();
  const isFocused = useIsFocused();
  useEffect(() => {
    if (!isFocused) return;
    GlobalData.gathrSummaryPostData = null;
  }, [isFocused]);

  const handlers = AttendanceAnalyticsHandler.createOrUpdateCachedHandlers(postData.gathrPostData, postData.rsvpMappings);
  const totals = handlers.reduce(
    (acc, handler) => ({
      memberPresent: acc.memberPresent + handler.memberPresent,
      memberAbsent: acc.memberAbsent + handler.memberAbsent,
      guestPresent: acc.guestPresent + handler.guestPresent,
      guestAbsent: acc.guestAbsent + handler.guestAbsent,
    }),
    { memberPresent: 0, memberAbsent: 0, guestPresent: 0, guestAbsent: 0 }
  );

  const metrics = [
    formatPercentage((totals.memberPresent + totals.guestPresent) / (totals.memberPresent + totals.guestPresent + totals.memberAbsent + totals.guestAbsent)),
    formatPercentage(totals.memberPresent / (totals.memberPresent + totals.memberAbsent)),
    formatPercentage(totals.memberPresent / (totals.memberPresent + totals.guestPresent)),
  ];

  return (
    <TouchableOpacity className="m-2 flex-row" onPress={() => {
      GlobalData.gathrSummaryPostData = postData;
      router.push("summaryIndividual");
    }}>
      <Image
        className="rounded mr-2"
        source={postData.gathrPostData.mediaUrls[0].thumbUrl}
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
                // handler.updatePoints(points); TODO: handle points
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