import React from "react"
import { useLocalSearchParams } from "expo-router";


import { OrgProps } from "@/utils/interfaces";
import HomeView from "@/components/homeView";
import { GlobalData } from "@/utils/globalData";

// when navigating to another feed that is not on the root home view, we use this view
// which is effectively Home with additional params
const OrgPage = () => <HomeView isHomePage={false} {...GlobalData.orgProps} />;

export default OrgPage;