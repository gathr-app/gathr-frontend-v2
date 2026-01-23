import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import React, { useEffect, useState } from "react";
import { Alert, Platform, RefreshControl, ScrollView, Text, TouchableOpacity, View } from "react-native";
import ContextMenu from "react-native-context-menu-view";

import { AttendanceAnalyticsHandler, propagatePostUpdate, sendAnalyticsMail } from "@/utils/api/org";
import { formatTimeLocal, showAlert } from "@/utils/helpers";
import { RsvpMapping, AttendancePerson, GathrPostData } from "@/utils/interfaces";
import { Spinner } from "../progress";
import { GlobalData } from "@/utils/globalData";

const rsvpTextMappings = {
  accepted: ["Accepted", "text-appSuccess"],
  declined: ["Declined", "text-appDanger"],
  tentative: ["Tentative", "text-appForeground"],
  notResponded: ["Not Responded", "text-appSecondary"],
  notInvited: ["No RSVP", "text-appSecondary"],
};

const Analytics: React.FC<{ gathrPostData: GathrPostData, rsvpMappings: RsvpMapping[] | null }> = ({ gathrPostData, rsvpMappings }) => {

  const [attendanceList, setAttendanceList] = useState<{
    list: AttendancePerson[];
    accepted: number;
    declined: number;
    tentative: number;
    notResponded: number;
    memberPresent: number;
    memberAbsent: number;
    guestPresent: number;
    guestAbsent: number;
  } | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const runAttendanceUpdate = async () => {
    if (rsvpMappings === null) return;
    const handlers = AttendanceAnalyticsHandler.createOrUpdateCachedHandlers(gathrPostData.docId, rsvpMappings);
    const handler = handlers[0]; // TODO: multiple handlers
    setAttendanceList(null);
    await handler.load()
    setAttendanceList({
      list: handler.attendanceList,
      accepted: handler.rsvpStatuses.accepted,
      declined: handler.rsvpStatuses.declined,
      tentative: handler.rsvpStatuses.tentative,
      notResponded: handler.rsvpStatuses.notResponded,
      memberPresent: handler.memberPresent,
      memberAbsent: handler.memberAbsent,
      guestPresent: handler.guestPresent,
      guestAbsent: handler.guestAbsent,
    });
  };

  useEffect(() => {
    runAttendanceUpdate();
  }, []);

  if (attendanceList === null || rsvpMappings === null) return <Spinner />;
  return (
    <ScrollView contentContainerClassName="flex-grow" showsVerticalScrollIndicator={false} refreshControl={
      <RefreshControl
        refreshing={isRefreshing}
        onRefresh={() => {
          setIsRefreshing(true);
          AttendanceAnalyticsHandler.getHandlersFromRemote(gathrPostData.docId).then((handlers) => {
            const handler = handlers[0]; // TODO: multiple handlers
            handler.load().then(() => {
              GlobalData.writePostFlag = "attendanceRefresh";
              propagatePostUpdate("update", "docId", gathrPostData.docId, { rsvpMappings: handler.rsvpMappings });
              setIsRefreshing(false);
              setAttendanceList((curr) => ({
                ...curr!,
                list: handler.attendanceList,
                memberPresent: handler.memberPresent,
                memberAbsent: handler.memberAbsent,
                guestPresent: handler.guestPresent,
                guestAbsent: handler.guestAbsent,
              }));
            })
          });
        }}
      />
    }>
      {attendanceList.list.length === 0 ? <Text className="text-appPrimary mx-auto mt-4 font-light italic">No attendance data :(</Text> :
        <>
          <View className="flex-row mt-2 mb-4 mx-2 justify-between items-center">
            <Text className="font-bold text-appPrimary text-lg">RSVP and Attendance Data</Text>
            <ContextMenu dropdownMenuMode actions={[
              { title: "Copy attendance link" },
              { title: "Export attendance and RSVP data" },
            ]} onPress={(e) => {
              if (e.nativeEvent.index === 0) {
                const setClipboard = Platform.OS === "ios" ? Clipboard.setUrlAsync : Clipboard.setStringAsync;
                setClipboard(`https://getgathr.app/app/home?formId=${gathrPostData.docId}&occurrence=${0}`); // TODO: select occurence
                showAlert("Link copied!");
              } else if (e.nativeEvent.index === 1) {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
                const handlers = AttendanceAnalyticsHandler.createOrUpdateCachedHandlers(gathrPostData.docId, rsvpMappings);
                const handler = handlers[0]; // TODO: multiple handlers
                const csv = handler.constructCsv();
                if (csv === "") {
                  Alert.alert(
                    "",
                    "There is no data to export.",
                    [
                      { text: "Got It", style: "cancel" },
                    ],
                    { cancelable: true }
                  );
                  return;
                }
                sendAnalyticsMail(gathrPostData.title, csv).then((isSuccess) => {
                  if (isSuccess) {
                    showAlert("Data sent to your email");
                  }
                });
              }
            }}>
              <TouchableOpacity className="bg-appForeground rounded px-4 py-2">
                <Text className="text-appPrimary">Actions</Text>
              </TouchableOpacity>
            </ContextMenu>
          </View>
          <View className="bg-appBackground2 h-[1] mx-2" />
          <View className="flex-row mx-2 mb-2 mt-2">
            <Text className="mr-auto text-appPrimary font-semibold mb-auto">RSVP Summary</Text>
            <View className="mr-2">
              <Text className="text-appSecondary italic">{`Accepted: ${attendanceList.accepted}`}</Text>
              <Text className="text-appSecondary italic">{`Declined: ${attendanceList.declined}`}</Text>
            </View>
            <View className="mr-2">
              <Text className="text-appSecondary italic">{`Tentative: ${attendanceList.tentative}`}</Text>
              <Text className="text-appSecondary italic">{`Not Responded: ${attendanceList.notResponded}`}</Text>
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
              <Text className="text-appSecondary italic">{attendanceList.memberPresent}</Text>
              <Text className="text-appSecondary italic">{attendanceList.memberAbsent}</Text>
              <Text className="text-appSecondary italic">{attendanceList.memberPresent + attendanceList.memberAbsent}</Text>
            </View>
            <View className="gap-1">
              <Text className="text-appSecondary italic">Guest</Text>
              <Text className="text-appSecondary italic">{attendanceList.guestPresent}</Text>
              <Text className="text-appSecondary italic">{attendanceList.guestAbsent}</Text>
              <Text className="text-appSecondary italic">{attendanceList.guestPresent + attendanceList.guestAbsent}</Text>
            </View>
            <View className="gap-1">
              <Text className="text-appSecondary italic">Total</Text>
              <Text className="text-appSecondary italic">{attendanceList.memberPresent + attendanceList.guestPresent}</Text>
              <Text className="text-appSecondary italic">{attendanceList.memberAbsent + attendanceList.guestAbsent}</Text>
              <Text className="text-appSecondary italic">{attendanceList.memberPresent + attendanceList.memberAbsent + attendanceList.guestPresent + attendanceList.guestAbsent}</Text>
            </View>
          </View>
          <View className="bg-appBackground2 h-[1] mx-2 mb-4" />
          {attendanceList.list.map((person, idx) =>
            <TouchableOpacity key={idx} className="flex-row bg-appBackground2 rounded mx-2 px-2 py-1 mb-2 items-center">
              <View className="mr-auto gap-1">
                <Text className="text-appPrimary font-semibold">{person.name}</Text>
                <Text className={`${person.isMember ? "text-appSecondary" : "text-appForeground"} italic`}>{person.isMember ? "Member" : "Guest"}</Text>
              </View>
              <View className="gap-1">
                <Text className={`${rsvpTextMappings[person.rsvpStatus][1]} font-bold ml-auto`}>{rsvpTextMappings[person.rsvpStatus][0]}</Text>
                <Text className={`${person.showedUp ? "text-appSuccess" : "text-appDanger"} font-bold ml-auto`}>{person.showedUp ? `Attended at ${formatTimeLocal(person.showedUpTime!)}` : "Not Showed Up"}</Text>
              </View>
            </TouchableOpacity>
          )}
        </>
      }
    </ScrollView>
  );
};

export default Analytics;