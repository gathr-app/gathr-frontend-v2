export const instagram = {
  INSTAGRAM_CLIENT_ID: "1289896682181359",
  INSTAGRAM_REDIRECT_URI: "https://getgathr.app/oauth/create",
  INSTAGRAM_PERMISSIONS: "instagram_business_basic",
};

export const azure = {
  TENANT_ID: "organizations",
  CLIENT_ID: "5fa04e46-5c9d-4b98-81c2-c467f81729a6",
};

export const majors = [
  "Accounting",
  "Advertising",
  "Aerospace Engineering",
  "African American Studies",
  "African Languages",
  "Agricultural Education and Communication",
  "Agricultural Operations Management",
  "Animal Sciences",
  "Anthropology",
  "Applied Physiology and Kinesiology",
  "Arabic",
  "Architecture",
  "Art History",
  "Art",
  "Astronomy and Astrophysics",
  "Biological Engineering",
  "Biology",
  "Biomedical Engineering",
  "Botany",
  "Business Administration",
  "Chemical Engineering",
  "Chemistry",
  "Chinese",
  "Civil Engineering",
  "Classical Studies",
  "Communication Sciences and Disorders",
  "Computer Engineering",
  "Computer Science",
  "Construction Management",
  "Criminology",
  "Dance",
  "Data Science",
  "Dietetics",
  "Digital Arts and Sciences",
  "Early Childhood Education",
  "Economics",
  "Education Sciences",
  "Electrical Engineering",
  "Elementary Education",
  "English",
  "Entomology and Nematology",
  "Environmental Engineering",
  "Environmental Science",
  "Family, Youth and Community Sciences",
  "Finance",
  "Fire and Emergency Services",
  "Food and Resource Economics",
  "Food Science",
  "Forest Resources and Conservation",
  "French and Francophone Studies",
  "Geography",
  "Geology",
  "Geomatics",
  "German",
  "Graphic Design",
  "Health Education and Behavior",
  "Health Science",
  "Hebrew",
  "History",
  "Horticultural Science",
  "Industrial and Systems Engineering",
  "Information Systems",
  "Interior Design",
  "International Studies",
  "Italian",
  "Japanese",
  "Jewish Studies",
  "Journalism",
  "Landscape Architecture",
  "Linguistics",
  "Management",
  "Marine Sciences",
  "Marketing",
  "Materials Science and Engineering",
  "Mathematics",
  "Mechanical Engineering",
  "Media Production, Management, and Technology",
  "Microbiology and Cell Science",
  "Music",
  "Natural Resource Conservation",
  "Nuclear Engineering",
  "Nursing",
  "Nutritional Sciences",
  "Pharmacy",
  "Philosophy",
  "Physics",
  "Plant Science",
  "Political Science",
  "Portuguese",
  "Psychology",
  "Public Health",
  "Public Relations",
  "Religion",
  "Russian",
  "Sociology",
  "Soil, Water, and Ecosystem Sciences",
  "Spanish",
  "Sport Management",
  "Statistics",
  "Sustainability and the Built Environment",
  "Sustainability Studies",
  "Theatre",
  "Tourism, Hospitality and Event Management",
  "Wildlife Ecology and Conservation",
  "Women's Studies",
  "Zoology"
];

export const tags = [
  "Free Food",
  "Film",
  "Dance",
  "Music",
  "Culture",
  "Sports",
  "Games",
  "Outdoors",
  "Party",
  "Meet People"
];

export const categories = [
  "Culture",
  "Faith",
  "Business",
  "Engineering",
  "Visual Art",
  "Music",
  "Medical Science",
  "Literature",
  "Performing Arts",
  "Communications",
  "Law and Government",
  "Gaming",
  "Advertisement",
  "Academic Development",
  "Volunteer",
  "Environment"
]

const culture = require("@/assets/categories/culture.png");
const tech = require("@/assets/categories/tech.png");
const business = require("@/assets/categories/business.png");
const engineering = require("@/assets/categories/engineering.png");
const visualArts = require("@/assets/categories/visual_arts.png");
const faith = require("@/assets/categories/faith.png");
const music = require("@/assets/categories/music.png");
const sports = require("@/assets/categories/sports.png");
const medical = require("@/assets/categories/medical.png");
const literature = require("@/assets/categories/literature.png");
const performingArts = require("@/assets/categories/performing_arts.png");
const communications = require("@/assets/categories/communications.png");
const lawAndGovernment = require("@/assets/categories/law_and_government.png");
const gaming = require("@/assets/categories/gaming.png");
const advertising = require("@/assets/categories/advertising.png");
const academicDevelopment = require("@/assets/categories/academic_dev.png");
const volunteer = require("@/assets/categories/volunteer.png");
const environment = require("@/assets/categories/environment.png");

export const escapeCategories = [
  { id: 1, name: "Culture", imageUrl: culture },
  { id: 2, name: "Tech", imageUrl: tech },
  { id: 3, name: "Business", imageUrl: business },
  { id: 4, name: "Engineering", imageUrl: engineering },
  { id: 5, name: "Visual Art", imageUrl: visualArts },
  { id: 6, name: "Faith", imageUrl: faith },
  { id: 7, name: "Music", imageUrl: music },
  { id: 8, name: "Sports", imageUrl: sports },
  { id: 9, name: "Medical Sciences", imageUrl: medical },
  { id: 10, name: "Literature", imageUrl: literature },
  { id: 11, name: "Performing Arts", imageUrl: performingArts },
  { id: 12, name: "Communications", imageUrl: communications },
  { id: 13, name: "Law and\nGovernment", imageUrl: lawAndGovernment },
  { id: 14, name: "Gaming", imageUrl: gaming },
  { id: 15, name: "Advertisement", imageUrl: advertising },
  { id: 16, name: "Academic\nDevelopment", imageUrl: academicDevelopment },
  { id: 17, name: "Volunteer", imageUrl: volunteer },
  { id: 18, name: "Environment", imageUrl: environment }
];

export const FEED_IMAGE_MAX_ASPECT_RATIO = 1.5;