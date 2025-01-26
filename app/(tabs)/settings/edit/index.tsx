import { View, Text, FlatList, TouchableOpacity, ScrollView } from "react-native";
import React, { useState, useEffect, useMemo } from "react";
import { Avatar, Icon } from "@rneui/themed";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useGlobalContext } from "../../../_layout";
import { tags, majors } from "@/utils/constants";
import { TagsPill } from "@/components/interestsPill";
import { Dropdown } from "@/components/dropdown";
import PossiblyDisabledButton from "@/components/buttons/PossiblyDisabledButton";

const years = Array.from({ length: 6 }, (_, idx) => String(idx + new Date().getFullYear()));

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;


const getInitals = (fullname) => {
    const nameParts = fullname.split(" ");
    let initials = "";

    for (let part of nameParts) {
        initials += part.charAt(0).toUpperCase();
    }

    return initials;
};

const Edit = () => {

    const { user } = useGlobalContext();
    const givenName = useMemo(() => user.name.split(",")[1]?.trim() ?? user.name, []);
    const initials = getInitals(givenName);
    const router = useRouter();

    const [selectedMajorIdx, setSelectedMajorIdx] = useState<null | number>(null);
    const [selectedYearIdx, setSelectedYearIdx] = useState<null | number>(null);
    const [tagSelectionState, setTagSelectionState] = useState<boolean[]>(Array(tags.length).fill(false));

    return (
        <View className="flex-1 bg-appBackground">
            <View className="flex-row items-center justify-between mt-4">
                <Icon
                    color={colors.appPrimary}
                    name="arrow-back-ios-new"
                    size={25}
                    type="material"
                    onPress={() => router.back()}
                    containerStyle={{ position: "absolute", zIndex: 10 }}
                />
                <Text className="text-appPrimary text-2xl font-bold text-center flex-1">Edit Profile</Text>
            </View>


            <View className="items-center my-6">
                <Avatar
                    size={100}
                    rounded
                    title={initials}
                    containerStyle={{
                        backgroundColor: colors.appForeground,
                        marginRight: 15,
                        shadowColor: "#000",
                        shadowOpacity: 0.1,
                        shadowRadius: 8,
                    }}
                />
                <Text className="font-bold text-2xl text-center text-appPrimary my-6 ml-2">{givenName}</Text>
            </View>


            <View className="mb-3 mx-2 flex-row">
                <Dropdown
                    defaultText="Existing Major"
                    options={majors}
                    selectedIdx={selectedMajorIdx}
                    setSelectedIdx={setSelectedMajorIdx}
                />
            </View>

            <View className="mb-2 mx-2 flex-row">
                <Dropdown
                    defaultText="Existing Grad Year"
                    options={years}
                    selectedIdx={selectedYearIdx}
                    setSelectedIdx={setSelectedYearIdx}
                    textPrefix="Class of "
                />
            </View>

            <Text className="mt-4 mb-2 ml-2 text-lg text-center text-appPrimary">Edit your interests</Text>
            <ScrollView>
                <View className="flex-row flex-wrap px-2">
                    {tags.map((tag, idx) => <TagsPill key={idx} idx={idx} isSelected={tagSelectionState[idx]} text={tag} setSelection={setTagSelectionState} />)}
                </View>
            </ScrollView>

            <PossiblyDisabledButton text="Continue" disabled={selectedMajorIdx === null || selectedYearIdx === null} action={async () => {
                if (selectedMajorIdx === null || selectedYearIdx === null) return;
                const selectedTags = tags.filter((_, idx) => tagSelectionState[idx]);
            }} />
        </View>


    )
}

export default Edit;