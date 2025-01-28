import { View, Text, TouchableOpacity, ScrollView } from "react-native";
import React, { useEffect, useRef, useState } from "react";
import * as Haptics from "expo-haptics";

import { AttendanceItem, AttendanceStatus } from "@/utils/interfaces";
import { Spinner } from "../progress";
import { InstagramMemberListCache } from "@/utils/cache";
import { useGlobalContext } from "@/app/_layout";
import { sendAnalyticsMail } from "@/utils/api/azure";
import { showAlert } from "@/utils/helpers";

interface AttendancePerson {
  attendanceStatus: AttendanceStatus;
  email: string;
  isMember: boolean;
}

const attendanceTextMappings = {
  accepted: ["Accepted", "text-appSuccess"],
  declined: ["Declined", "text-appDanger"],
  tentative: ["Tentative", "text-appForeground"],
  notResponded: ["Not Responded", "text-appSecondary"],
};

const Analytics: React.FC<{ attendanceItem: AttendanceItem | null, title: string }> = ({ attendanceItem, title  }) => {

  const [attendanceList, setAttendanceList] = useState<{
    list: AttendancePerson[],
    accepted: number,
    declined: number,
    tentative: number,
    notResponded: number,
  } | null>(null);

  const { user } = useGlobalContext();
  const csvContent = useRef("");

  useEffect(() => {
    const runAsync = async () => {
      if (attendanceItem === null) {
        setAttendanceList({
          list: [],
          accepted: 0,
          declined: 0,
          tentative: 0,
          notResponded: 0,
        });
        return;
      }
      const memberList = await InstagramMemberListCache.getMemberList();
      const memberSet = new Set(memberList);
      const notRespondedSet = new Set(memberList);
      for (const item of [...attendanceItem.accepted, ...attendanceItem.declined, ...attendanceItem.tentative]) {
        notRespondedSet.delete(item);
      }
      const notRespondedList = Array.from(notRespondedSet);
      const newList: AttendancePerson[] = [];
      csvContent.current = "Email,Attendance Status,Member Status\n";
      const addToList = (arr: string[], attendanceStatus: AttendanceStatus) => {
        newList.push(...arr.map((email) => {
          const isMember = memberSet.has(email);
          csvContent.current += `${email},${attendanceTextMappings[attendanceStatus][0]},${isMember ? "Member" : "Guest"}\n`;
          return {
            attendanceStatus,
            email,
            isMember,
          };
        }));
      };
      addToList(attendanceItem.accepted, "accepted");
      addToList(attendanceItem.declined, "declined");
      addToList(attendanceItem.tentative, "tentative");
      addToList(notRespondedList, "notResponded");
      setAttendanceList({
        list: newList,
        accepted: attendanceItem.accepted.length,
        declined: attendanceItem.declined.length,
        tentative: attendanceItem.tentative.length,
        notResponded: notRespondedList.length,
      });
    };
    runAsync();
  }, []);

  if (attendanceList === null) return <Spinner />;
  if (attendanceList.list.length === 0) return (
    <Text className="text-appPrimary mx-auto mt-8 font-light italic">No attendance data</Text>
  );
  return (
    <ScrollView>
      <View className="flex-row mx-2 mb-4 mt-2">
        <View className="mr-2">
          <Text className="text-appSecondary italic">{`Accepted: ${attendanceList.accepted}`}</Text>
          <Text className="text-appSecondary italic">{`Declined: ${attendanceList.declined}`}</Text>
        </View>
        <View className="mr-auto">
          <Text className="text-appSecondary italic">{`Tentative: ${attendanceList.tentative}`}</Text>
          <Text className="text-appSecondary italic">{`Not Responded: ${attendanceList.notResponded}`}</Text>
        </View>
        <TouchableOpacity className="bg-appForeground rounded px-4 py-2" onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
          sendAnalyticsMail(user.azureAccessToken!, title, user.email, csvContent.current).then((isSuccess) => {
            isSuccess && showAlert("Data sent to your email");
          });
        }}>
          <Text className="text-appPrimary">Export</Text>
        </TouchableOpacity>
      </View>
      {attendanceList.list.map((person, idx) =>
        <TouchableOpacity key={idx} className="flex-row bg-appBackground2 rounded mx-2 px-2 py-1 mb-2 items-center">
          <View className="mr-auto gap-1">
            <Text className="text-appPrimary font-semibold">{person.email}</Text>
            <Text className={`${person.isMember ? "text-appSecondary" : "text-appForeground"} italic`}>{person.isMember ? "Member" : "Guest"}</Text>
          </View>
          <Text className={`${attendanceTextMappings[person.attendanceStatus][1]} font-bold`}>{attendanceTextMappings[person.attendanceStatus][0]}</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
};

export default Analytics;