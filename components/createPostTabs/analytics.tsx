import { View, Text, TouchableOpacity, ScrollView, Linking } from "react-native";
import React, { useEffect, useRef, useState } from "react";
import * as Haptics from "expo-haptics";
import ContextMenu from "react-native-context-menu-view";
import * as Clipboard from "expo-clipboard";

import { AttendanceItem, AttendanceStatus } from "@/utils/interfaces";
import { Spinner } from "../progress";
import { AttendanceCache, InstagramMemberListCache } from "@/utils/cache";
import { useGlobalContext } from "@/app/_layout";
import { sendAnalyticsMail } from "@/utils/api/azure";
import { showAlert } from "@/utils/helpers";
import { getNamesForEmails } from "@/utils/api/org";

interface AttendancePerson {
  attendanceStatus: AttendanceStatus;
  email: string;
  name: string;
  isMember: boolean;
  showedUp: boolean;
  showedUpTime: Date | null;
}

const attendanceTextMappings = {
  accepted: ["Accepted", "text-appSuccess"],
  declined: ["Declined", "text-appDanger"],
  tentative: ["Tentative", "text-appForeground"],
  notResponded: ["Not Responded", "text-appSecondary"],
  notInvited: ["No RSVP", "text-appSecondary"],
};

const Analytics: React.FC<{ attendanceItem: AttendanceItem, title: string }> = ({ attendanceItem, title }) => {

  const formatDateFlorida = (date: Date) => {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true
    }).format(date);
  };

  const formatTimeFlorida = (date: Date) => {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true
    }).format(date);
  };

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

  const { user } = useGlobalContext();
  const csvContent = useRef("");

  useEffect(() => {
    const runAsync = async () => {
      const memberList = await InstagramMemberListCache.getMemberList();
      const memberSet = new Set(memberList);
      const showedUpList = await AttendanceCache.getShowedUp(attendanceItem.formId);
      if (showedUpList === null) return;
      const allEmails = Array.from(new Set([
        ...memberList,
        ...attendanceItem.accepted,
        ...attendanceItem.declined,
        ...attendanceItem.tentative,
        ...attendanceItem.notResponded,
        ...showedUpList.map((showedUpItem) => showedUpItem.email)
      ]));
      const allNames = await getNamesForEmails(allEmails);
      if (allNames === null) return;
      const emailNameMapping: Record<string, string> = {};
      for (let i = 0; i < allNames.length; i++) {
        emailNameMapping[allEmails[i]] = allNames[i];
      }
      csvContent.current = "Email,Name,RSVP,Member Status,Showed Up,Show-Up Time\n";
      const rsvpMappings: Record<string, AttendanceStatus> = {}
      const constructRsvpMapping = (arr: string[], attendanceStatus: AttendanceStatus) => {
        arr.forEach((email) => {
          rsvpMappings[email] = attendanceStatus;
        });
      };
      constructRsvpMapping(attendanceItem.accepted, "accepted");
      constructRsvpMapping(attendanceItem.declined, "declined");
      constructRsvpMapping(attendanceItem.tentative, "tentative");
      constructRsvpMapping(attendanceItem.notResponded, "notResponded");
      let memberPresent = 0;
      let memberAbsent = 0;
      let guestPresent = 0;
      let guestAbsent = 0;
      const analyticsList: AttendancePerson[] = showedUpList.map((showedUpItem) => {
        const email = showedUpItem.email;
        const name = emailNameMapping[email];
        const isMember = memberSet.has(email);
        const rsvp = rsvpMappings[email] ?? "notInvited";
        const res = {
          email: email,
          name: name,
          showedUp: true,
          showedUpTime: showedUpItem.timestamp,
          attendanceStatus: rsvp,
          isMember: isMember,
        };
        if (isMember) {
          memberPresent += 1;
        } else {
          guestPresent += 1;
        }
        csvContent.current += `${email},"${name}",${attendanceTextMappings[rsvp][0]},${isMember ? "Member" : "Guest"},Yes,"${formatDateFlorida(showedUpItem.timestamp)}"\n`;
        memberSet.delete(email);
        delete rsvpMappings[email];
        return res;
      });
      analyticsList.push(
        ...Array.from(memberSet).map((email) => {
          const rsvp = rsvpMappings[email] ?? "notInvited";
          const name = emailNameMapping[email];
          const res: AttendancePerson = {
            email: email,
            name: name,
            showedUp: false,
            showedUpTime: null,
            attendanceStatus: rsvpMappings[email] ?? "notInvited",
            isMember: true,
          };
          memberAbsent += 1;
          csvContent.current += `${email},"${name}",${attendanceTextMappings[rsvp][0]},Member,No,N/A\n`;
          delete rsvpMappings[email];
          return res;
        })
      );
      analyticsList.push(
        ...Object.entries(rsvpMappings).map(([key, val]) => {
          guestAbsent += 1;
          const name = emailNameMapping[key];
          csvContent.current += `${key},"${name}",${attendanceTextMappings[val][0]},Guest,No,N/A\n`;
          return {
            email: key,
            showedUp: false,
            showedUpTime: null,
            attendanceStatus: val,
            isMember: false,
          } as AttendancePerson;
        })
      );
      setAttendanceList({
        list: analyticsList,
        accepted: attendanceItem.accepted.length,
        declined: attendanceItem.declined.length,
        tentative: attendanceItem.tentative.length,
        notResponded: attendanceItem.notResponded.length,
        memberPresent: memberPresent,
        memberAbsent: memberAbsent,
        guestPresent: guestPresent,
        guestAbsent: guestAbsent,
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
      <View className="flex-row mt-2 mb-4 mx-2 justify-between items-center">
        <Text className="font-bold text-appPrimary text-lg">RSVP and Attendance Data</Text>
        <ContextMenu dropdownMenuMode actions={[
          { title: "Copy prefilled attendance form link" },
          { title: "Open attendance form" },
          { title: "Export attendance and RSVP data" },
        ]} onPress={(e) => {
          if (e.nativeEvent.index === 0) {
            Clipboard.setUrlAsync(`https://getgathr.app/app/home?formId=${attendanceItem.formId}`);
            showAlert("Link copied!");
          } else if (e.nativeEvent.index === 1) {
            Linking.openURL(`https://docs.google.com/forms/d/${attendanceItem.formId}/viewform`);
          } else if (e.nativeEvent.index === 2) {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
            sendAnalyticsMail(user.azureAccessToken!, title, user.email, csvContent.current).then((isSuccess) => {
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
            <Text className={`${person.showedUp ? "text-appSuccess" : "text-appDanger"} font-bold ml-auto`}>{person.showedUp ? `Attended at ${formatTimeFlorida(person.showedUpTime!)}` : "Not Showed Up"}</Text>
          </View>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
};

export default Analytics;