import React from "react"
import { useLocalSearchParams } from "expo-router";

import HomeView from "@/components/homeView";
import { OrgProps } from "@/utils/interfaces";

// when navigating to another feed that is not on the root home view, we use this view
// which is effectively Home with additional params
const OrgPage = () => {
    const orgProps = useLocalSearchParams() as unknown as OrgProps;
    return <HomeView isHomePage={false} {...orgProps} />
};

export default OrgPage;