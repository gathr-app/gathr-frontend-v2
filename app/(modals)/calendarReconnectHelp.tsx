import React from "react";
import { DismissHeader } from "@/components/header";
import CalendarInstructions from "@/components/calendarInstructions";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";

const CalendarReconnectHelp = () => {
  return (
    <FixedSafeAreaView disableTopSafeArea className="bg-appBackground flex-1">
      <DismissHeader headerName="Connect Calendar" destination="home" />
      <CalendarInstructions isReconnectMode />
    </FixedSafeAreaView>
  )
}

export default CalendarReconnectHelp;