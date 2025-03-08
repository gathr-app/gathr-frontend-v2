import { View, Text } from "react-native";
import React from "react";
import { AttendanceItem, GathrPostData } from "@/utils/interfaces";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import Analytics from "@/components/createPostTabs/analytics";
import { GlobalData } from "@/utils/globalData";
import { DismissHeader } from "@/components/header";

const SummaryIndividual= () => {
  if (GlobalData.gathrAttendancePostData === null) return;
  return (
    <View className="flex-1 bg-appBackground">
      <DismissHeader headerName={GlobalData.gathrAttendancePostData.gathrPostData.title} />
      <Analytics gathrPostData={GlobalData.gathrAttendancePostData.gathrPostData} attendanceItem={GlobalData.gathrAttendancePostData.attendanceItem} />
    </View>
  );
};

export default SummaryIndividual;