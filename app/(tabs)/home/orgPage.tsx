import React from "react"
import Home from "."
import { useLocalSearchParams } from "expo-router";
import { OrgProps } from "@/utils/interfaces";

const OrgPage = () => {
    const orgProps = useLocalSearchParams() as unknown as OrgProps;
    return <Home isHomePage={false} {...orgProps} />
};

export default OrgPage;