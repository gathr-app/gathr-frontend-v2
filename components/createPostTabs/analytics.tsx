import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import React, { useEffect, useState } from "react";
import { Alert, Linking, RefreshControl, ScrollView, Text, TouchableOpacity, View } from "react-native";
import ContextMenu from "react-native-context-menu-view";

import { FormResponseHandler, sendAnalyticsMail } from "@/utils/api/org";
import { formatTimeLocal, showAlert } from "@/utils/helpers";
import { AttendanceItem, AttendancePerson, GathrPostData } from "@/utils/interfaces";
import { Spinner } from "../progress";
import { GlobalData } from "@/utils/globalData";
import { IgPostLoader } from "@/utils/api/instagram";
import { useGlobalContext } from "@/app/_layout";

const attendanceTextMappings = {
  accepted: ["Accepted", "text-appSuccess"],
  declined: ["Declined", "text-appDanger"],
  tentative: ["Tentative", "text-appForeground"],
  notResponded: ["Not Responded", "text-appSecondary"],
  notInvited: ["No RSVP", "text-appSecondary"],
};

const Analytics: React.FC<{ gathrPostData: GathrPostData, attendanceItem: AttendanceItem | null }> = ({ gathrPostData, attendanceItem }) => {

  const { user } = useGlobalContext();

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
    if (attendanceItem === null) return;
    console.log("Attendance item", attendanceItem);
    const attendanceHandler = FormResponseHandler.getHandlerFromAttendanceCache(attendanceItem);
    setAttendanceList(null);
    await attendanceHandler.refreshIfNeeded()
    setAttendanceList({
      list: attendanceHandler.attendanceList,
      accepted: attendanceItem.accepted.length,
      declined: attendanceItem.declined.length,
      tentative: attendanceItem.tentative.length,
      notResponded: attendanceItem.notResponded.length,
      memberPresent: attendanceHandler.memberPresent,
      memberAbsent: attendanceHandler.memberAbsent,
      guestPresent: attendanceHandler.guestPresent,
      guestAbsent: attendanceHandler.guestAbsent,
    });
  };

  useEffect(() => {
    runAttendanceUpdate();
  }, []);

  if (attendanceList === null || attendanceItem === null) return <Spinner />;
  if (attendanceList.list.length === 0) return (
    <Text className="text-appPrimary mx-auto mt-8 font-light italic">No attendance data</Text>
  );
  return (
    <ScrollView showsVerticalScrollIndicator={false} refreshControl={
      <RefreshControl
        refreshing={isRefreshing}
        onRefresh={() => {
          setIsRefreshing(true);
          FormResponseHandler.getHandlerFromRemote(gathrPostData.docId).then((handler) => {
            handler.refresh().then(() => {
              GlobalData.writePostFlag = "attendanceRefresh";
              IgPostLoader.postData = IgPostLoader.postData.map((post) => {
                if (post.gathrPostData?.docId === gathrPostData.docId) {
                  return {
                    ...post,
                    attendanceItem: handler.attendanceItem,
                  };
                }
                return post;
              });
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
      <View className="flex-row mt-2 mb-4 mx-2 justify-between items-center">
        <Text className="font-bold text-appPrimary text-lg">RSVP and Attendance Data</Text>
        <ContextMenu dropdownMenuMode actions={[
          { title: "Copy prefilled attendance form link" },
          { title: "Edit attendance form" },
          { title: "Export attendance and RSVP data" },
        ]} onPress={(e) => {
          if (e.nativeEvent.index === 0) {
            Clipboard.setUrlAsync(`https://getgathr.app/app/home?formId=${attendanceItem.formId}`);
            showAlert("Link copied!");
          } else if (e.nativeEvent.index === 1) {
            Linking.openURL(`https://accounts.google.com/AccountChooser?continue=https://docs.google.com/forms/d/${attendanceItem.formId}/edit&Email=${user.email}`);
          } else if (e.nativeEvent.index === 2) {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
            const csv = FormResponseHandler.getHandlerFromAttendanceCache(attendanceItem!).constructCsv();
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
              isSuccess && showAlert("Data sent to your email");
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
            <Text className={`${attendanceTextMappings[person.attendanceStatus][1]} font-bold ml-auto`}>{attendanceTextMappings[person.attendanceStatus][0]}</Text>
            <Text className={`${person.showedUp ? "text-appSuccess" : "text-appDanger"} font-bold ml-auto`}>{person.showedUp ? `Attended at ${formatTimeLocal(person.showedUpTime!)}` : "Not Showed Up"}</Text>
          </View>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
};

export default Analytics;