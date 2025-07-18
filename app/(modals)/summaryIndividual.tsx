import { View, Text } from "react-native";
import React from "react";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import Analytics from "@/components/createPostTabs/analytics";
import { GlobalData } from "@/utils/globalData";
import { DismissModalHeader } from "@/components/header";

const SummaryIndividual= () => {
  if (GlobalData.gathrSummaryPostData === null) return;
  return (
    <View className="flex-1 bg-appBackground">
      <DismissModalHeader headerName={GlobalData.gathrSummaryPostData.gathrPostData.title} />
      <Analytics gathrPostData={GlobalData.gathrSummaryPostData.gathrPostData} rsvpItem={GlobalData.gathrSummaryPostData.rsvpItem} />
    </View>
  );
};

export default SummaryIndividual;