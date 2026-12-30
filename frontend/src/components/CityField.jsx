import { useState } from "react";
import { findCity, suggestCities } from "../lib/cities.js";
import { useCities } from "../lib/useCities.js";
import Field from "./Field.jsx";

/** Text box that suggests US towns. Any text is allowed; a town we don't know just isn't on the map. */
export default function CityField({ value, ...props }) {
  const [focused, setFocused] = useState(false);
  const typed = (value ?? "").trim();
  const cities = useCities(focused || typed !== "");
  const suggestions = cities && focused ? suggestCities(cities, typed) : [];
  const unknown = cities && !focused && typed !== "" && !findCity(cities, typed);

  return (
    <Field
      {...props}
      kind="text"
      value={value}
      suggestions={suggestions}
      hint={unknown ? "Not on our map. Try a bigger town nearby." : undefined}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    />
  );
}
