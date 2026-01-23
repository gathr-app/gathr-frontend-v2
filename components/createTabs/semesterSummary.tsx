import { View, Text, TouchableOpacity, RefreshControl, ScrollView, Alert } from "react-native";
import React, { useEffect, useRef, useState } from "react";
import { formatPercentage, getRecentSemesters, showAlert } from "@/utils/helpers";
import { AttendanceAnalyticsHandler, sendAnalyticsMail } from "@/utils/api/org";
import ContextMenu from "react-native-context-menu-view";
import { MaterialIcons } from "@expo/vector-icons";
import SemesterSummaryItem from "../semesterSummaryItem";
import { RsvpMapping, GathrPostData } from "@/utils/interfaces";
import { Spinner } from "../progress";
import { summaryBarColors } from "@/utils/constants";
import { BarChartItem } from "../barChartItem";
// import SegmentedControl from "@react-native-segmented-control/segmented-control";
import * as Haptics from "expo-haptics";
import { useGlobalContext } from "@/app/_layout";
import colors from "@/colors";

const semesterOptions = getRecentSemesters(12);

const SemesterSummary = () => {

  const loadSummaryData = async (shouldRefresh: boolean = false) => {
    setSummaryData((curr) => ({
      ...curr,
      isLoading: true,
    }));
    await AttendanceAnalyticsHandler.loadAll(selectedSemester, shouldRefresh);
    setSummaryData((curr) => ({
      ...curr,
      postData: AttendanceAnalyticsHandler.semesterMappings[selectedSemester],
      stats: AttendanceAnalyticsHandler.stats[selectedSemester],
      isLoading: false,
    }));
  };

  const [selectedSemester, setSelectedSemester] = useState(semesterOptions[0]);
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);
  // const [segmentedSelectedIdx, setSegmentedSelectedIdx] = useState(0);
  const [summaryData, setSummaryData] = useState<{
    postData: { gathrPostData: GathrPostData, rsvpMappings: RsvpMapping[] }[];
    stats: {
      eventCount: number;
      accepted: number;
      declined: number;
      tentative: number;
      notResponded: number;
      memberPresent: number;
      memberAbsent: number;
      guestPresent: number;
      guestAbsent: number;
    } | null,
    isLoading: boolean;
  }>({
    postData: [],
    stats: null,
    isLoading: true,
  });

  const { user } = useGlobalContext();
  const lastCheckedOrgId = useRef(user.orgId)
  useEffect(() => {
    if (lastCheckedOrgId.current !== user.orgId) {
      AttendanceAnalyticsHandler.clear();
      lastCheckedOrgId.current = user.orgId;
    }
    loadSummaryData();
  }, [selectedSemester, user.orgId]);

  const metrics = summaryData.stats ? [
    formatPercentage((summaryData.stats.memberPresent + summaryData.stats.guestPresent) / (summaryData.stats.memberPresent + summaryData.stats.guestPresent + summaryData.stats.memberAbsent + summaryData.stats.guestAbsent)),
    formatPercentage(summaryData.stats.memberPresent / (summaryData.stats.memberPresent + summaryData.stats.memberAbsent)),
    formatPercentage(summaryData.stats.memberPresent / (summaryData.stats.memberPresent + summaryData.stats.guestPresent)),
  ] : null;

  return (
    <View className="flex-1">
      <ScrollView
        contentContainerStyle={{ paddingBottom: 160, flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isPullRefreshing}
            onRefresh={() => {
              if (summaryData.isLoading) return;
              setIsPullRefreshing(true);
              setSummaryData({
                postData: [],
                isLoading: true,
                stats: null,
              });
              loadSummaryData(true).then(() => {
                setIsPullRefreshing(false);
              });
            }}
          />
        }
      >
        {summaryData && summaryData.stats &&
          <>
            <View className="flex-row mx-2 my-4 items-center">
              <ContextMenu
                dropdownMenuMode
                className="flex-row items-center mr-auto"
                actions={semesterOptions.map((sem) => ({ title: sem }))}
                onPress={((e) => {
                  setSelectedSemester(semesterOptions[e.nativeEvent.index]);
                })}
              >
                <Text className="text-appPrimary text-lg font-bold mr-1">{`${selectedSemester} Summary`}</Text>
                <MaterialIcons
                  color={colors.appPrimary}
                  name="keyboard-arrow-down" size={25}
                />
              </ContextMenu>
              <ContextMenu
                dropdownMenuMode
                actions={[
                  { title: "Export attendance data" },
                  { title: "Export attendee points" },
                ]}
                onPress={(e) => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
                  if (summaryData.postData.length === 0) {
                    Alert.alert(
                      "",
                      "Please create an event first!",
                      [{ text: "Got It", style: "cancel" }],
                      { cancelable: true },
                    );
                    return;
                  }
                  if (e.nativeEvent.index === 0) {
                    const csvData = AttendanceAnalyticsHandler.constructFullCsv(selectedSemester);
                    sendAnalyticsMail(selectedSemester, csvData).then((isSuccess) => {
                      if (isSuccess) {
                        showAlert("Data sent to your email");
                      }
                    });
                  } else if (e.nativeEvent.index === 1) {
                    Alert.alert(
                      "",
                      "This feature is coming soon!",
                      [{ text: "Got It", style: "cancel" }],
                      { cancelable: true },
                    );
                  }
                }}
              >
                <TouchableOpacity className="bg-appForeground rounded px-4 py-2">
                  <Text className="text-appPrimary">Actions</Text>
                </TouchableOpacity>
              </ContextMenu>
            </View>
            <View className="bg-appBackground2 h-[1] mx-2 mb-2" />
            <View className="flex-row mx-2 mb-2">
              <Text className="mr-auto text-appPrimary font-semibold mb-auto">RSVP Summary</Text>
              <View className="mr-2">
                <Text className="text-appSecondary italic">{`Accepted: ${summaryData.stats.accepted}`}</Text>
                <Text className="text-appSecondary italic">{`Declined: ${summaryData.stats.declined}`}</Text>
              </View>
              <View className="mr-2">
                <Text className="text-appSecondary italic">{`Tentative: ${summaryData.stats.tentative}`}</Text>
                <Text className="text-appSecondary italic">{`Not Responded: ${summaryData.stats.notResponded}`}</Text>
              </View>
            </View>
            <View className="bg-appBackground2 h-[1] mx-2 mb-2" />
            <Text className="text-appPrimary font-semibold mx-2 mb-2">Attendance Summary</Text>
            <View className="flex-row justify-around mb-2">
              <View className="gap-1">
                <Text className="text-appBackground italic">Table</Text>
                <Text className="text-appSecondary italic">Showed Up</Text>
                <Text className="text-appSecondary italic">Didn't Show Up</Text>
                <Text className="text-appSecondary italic">Total</Text>
              </View>
              <View className="gap-1">
                <Text className="text-appSecondary italic">Member</Text>
                <Text className="text-appSecondary italic">{summaryData.stats.memberPresent}</Text>
                <Text className="text-appSecondary italic">{summaryData.stats.memberAbsent}</Text>
                <Text className="text-appSecondary italic">{summaryData.stats.memberPresent + summaryData.stats.memberAbsent}</Text>
              </View>
              <View className="gap-1">
                <Text className="text-appSecondary italic">Guest</Text>
                <Text className="text-appSecondary italic">{summaryData.stats.guestPresent}</Text>
                <Text className="text-appSecondary italic">{summaryData.stats.guestAbsent}</Text>
                <Text className="text-appSecondary italic">{summaryData.stats.guestPresent + summaryData.stats.guestAbsent}</Text>
              </View>
              <View className="gap-1">
                <Text className="text-appSecondary italic">Total</Text>
                <Text className="text-appSecondary italic">{summaryData.stats.memberPresent + summaryData.stats.guestPresent}</Text>
                <Text className="text-appSecondary italic">{summaryData.stats.memberAbsent + summaryData.stats.guestAbsent}</Text>
                <Text className="text-appSecondary italic">{summaryData.stats.memberPresent + summaryData.stats.memberAbsent + summaryData.stats.guestPresent + summaryData.stats.guestAbsent}</Text>
              </View>
            </View>
            <View className="bg-appBackground2 h-[1] mx-2 mb-2" />
            <Text className="text-appPrimary font-semibold mx-2 mb-2">Key Statistics</Text>
            <View className="gap-1 mx-2 mb-2" style={{height: 60}}>
              {metrics!.map((metric, idx) => <BarChartItem key={idx} color={summaryBarColors[idx]} fillPercentStr={metric} />)}
            </View>
            <View className="flex-row items-center mx-2">
              <View style={{backgroundColor: summaryBarColors[0]}} className="h-3 w-3 rounded-full mr-2" />
              <Text className="text-appSecondary italic">{`${metrics![0]} overall attendance rate`}</Text>
            </View>
            <View className="flex-row items-center mx-2">
              <View style={{backgroundColor: summaryBarColors[1]}} className="h-3 w-3 rounded-full mr-2" />
              <Text className="text-appSecondary italic">{`${metrics![1]} member attendance rate`}</Text>
            </View>
            <View className="flex-row items-center mx-2 mb-2">
              <View style={{backgroundColor: summaryBarColors[2]}} className="h-3 w-3 rounded-full mr-2" />
              <Text className="text-appSecondary italic">{`${metrics![2]} members among all attendees`}</Text>
            </View>
            <View className="bg-appBackground2 h-[1] mx-2 mb-2" />
            {/* <SegmentedControl
              style={{marginBottom: 8, marginHorizontal: 8}}
              values={["Statistics", "Points"]}
              selectedIndex={segmentedSelectedIdx}
              onChange={(e) => { setSegmentedSelectedIdx(e.nativeEvent.selectedSegmentIndex); }}
              tintColor={colors.appBackground}
              backgroundColor={colors.appBackground2}
              fontStyle={{ color: colors.appPrimary }}
            /> */}
            {/* {summaryData.postData.map((item, idx) => <SemesterSummaryItem key={idx} postData={item} isPointMode={segmentedSelectedIdx === 1} />)} */}
            {summaryData.postData.map((item, idx) => <SemesterSummaryItem key={idx} postData={item} isPointMode={false} />)}
          </>
        }
        {summaryData.postData.length !== 0 || isPullRefreshing ? null : summaryData.isLoading ?
          <Spinner className="mt-4" /> :
          <Text className="mx-auto text-appPrimary italic">No Events This Semester :(</Text>
        }
      </ScrollView>
    </View>
  )
};

export default SemesterSummary;