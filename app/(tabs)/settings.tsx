import { View, Button, Alert } from "react-native";
import React from "react";
import { useGlobalContext } from "../_layout";

const createCalendar = async (tok: string) => {
  try {
    const response = await fetch("https://graph.microsoft.com/v1.0/me/calendars", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tok}`, // Replace with your access token
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: "University Events Calendar", // Customize calendar name as needed
      }),
    });

    if (response.ok) {
      const calendarData = await response.json();
      Alert.alert("Calendar Created", `Calendar ID: ${calendarData.id}`);
      console.log(calendarData.id);
    } else {
      Alert.alert("Error", "Failed to create calendar.");
    }
  } catch (error) {
    Alert.alert("Error", (error as Error).message);
  }
};

const shareCalendar = async (tok: string) => {
  try {
    const calendarId = "AAMkADNlOTYzNDQxLWQ1NGItNDM2Zi1hNmQ3LTA1Njk4OWY3MzI2MwBGAAAAAADnRCrqk3XwSZgyJs78Dh37BwCKr4hla2GeQKP4m5UBwf_CAAAAAAEGAACKr4hla2GeQKP4m5UBwf_CAAN4FyFpAAA="; // Replace with the created calendar ID from createCalendar
    const response = await fetch(`https://graph.microsoft.com/beta/me/calendars/${calendarId}/calendarPermissions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tok}`, // Replace with your access token
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        emailAddress: {
          name: "My Organization",
        },
        role: "Editor", // Set permissions as needed
      }),
    });
    console.log(response)
    if (response.ok) {
      Alert.alert("Success", "Calendar shared with the organization.");
    } else {
      Alert.alert("Error", "Failed to share calendar.");
    }
  } catch (error) {
    Alert.alert("Error", (error as Error).message);
  }
};

const Settings = () => {

  const { user } = useGlobalContext();
  return (
    <View className="flex-1 items-center justify-center bg-appBackground">
      <Button title="Create Calendar" onPress={() => {createCalendar(user.azureAccessToken)}} />
      <Button title="Share Calendar" onPress={() => {shareCalendar(user.azureAccessToken)}} />
    </View>
  );
};

export default Settings;
