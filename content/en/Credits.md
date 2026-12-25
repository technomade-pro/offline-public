> Offline is created by Technomade.

## Origin

The content of the Survival encyclopaedia is based on the US Army document FM 3-05.70.

The Survival encyclopaedia and some of its images come from [Survival Manual](https://github.com/ligi/SurvivalManual), by ligi and its contributors, under the GNU GPL version 3 licence. The texts have been translated and modified by Technomade since November 2026.

Offline:

* translates all the chapters into French, converts measurements to the metric system and adapts the content to the French and European context, drawing on official sources;
* accesses the internet only to check for its updates at start-up, to download weather forecasts and exchange rates (automatically the first time, then at your request), to install the external apps, to download useful places around you (OpenStreetMap, on opening and at your request), to search for an address at your request (Base Adresse Nationale) and to correct the elevation of a track with IGN relief data, at the end of the hike. The content remains entirely offline;
* adds search, favourites, checklists and night mode.

The illustrations come from the original manual: some still contain text in English.

## Weather

The forecasts come from [Open-Meteo](https://open-meteo.com/), under the CC BY 4.0 licence. To obtain them, Offline sends your position rounded to the nearest kilometre, or that of the requested towns and route points. The town search uses data from [GeoNames](https://www.geonames.org/) (CC BY 4.0). The barometer trend follows the thresholds of the [Met Office marine glossary](https://weather.metoffice.gov.uk/guides/coast-and-sea/glossary): pressure change over the last three hours.

The exchange rates are the reference rates of the [European Central Bank](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.fr.html).

The photos of the French Sign Language alphabet are by Clairette, published on [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:French_manual_alphabet) under the CC BY-SA licence. The Morse code follows Recommendation ITU-R M.1677-1.

## Places around me

The useful places on the Map page (water, emergency services, shelters, supplies) come from [OpenStreetMap](https://www.openstreetmap.org/copyright): © OpenStreetMap contributors, data under the ODbL licence. They are obtained through the [Overpass](https://overpass-api.de/) service, by sending your position to define a 15 km radius.

## Stock

The names and categories of the products in stock come from [Open Food Facts](https://fr.openfoodfacts.org/), an open database under the [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) licence, © Open Food Facts contributors. Offline sends only the barcode, at your request and if there is a network. Barcodes are read with [ZXing](https://github.com/zxing/zxing) (Apache 2.0).

## Around me

- **Risks**: [Géorisques](https://www.georisques.gouv.fr/) (French ministry for the ecological transition, BRGM). Your position, rounded to the nearest kilometre, is sent to define the search area.
- **Resources around me**: [OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap contributors, ODbL, through the Overpass service, with your position rounded to the nearest kilometre; fuel shortages: [prix-carburants.gouv.fr](https://www.prix-carburants.gouv.fr/) (French ministry of the economy, Licence Ouverte).
- **National observatory**: RTE (éCO2mix and Ecowatt, through [ODRE](https://odre.opendatasoft.com/)), French ministry of the economy (fuel, [RappelConso](https://rappel.conso.gouv.fr/)), [VigiEau](https://vigieau.gouv.fr/), [Vigicrues](https://www.vigicrues.gouv.fr/) and [Météo-France](https://vigilance.meteofrance.fr/) (weather warnings, data.gouv.fr archive), under the Licence Ouverte. Only VigiEau and Géorisques (to find your municipality) receive your position, rounded to the nearest kilometre; VigiEau also receives it during the hourly alert check.
- **Map of the départements** (weather warnings): outlines based on [IGN Admin Express](https://geoservices.ign.fr/adminexpress), [Licence Ouverte](https://www.etalab.gouv.fr/licence-ouverte-open-licence), simplified by [france-geojson](https://github.com/gregoiredavid/france-geojson).

## External apps

CoMaps, F-Droid, LocalSend and Meshtastic are free software apps independent of Offline. Offline downloads them from the official F-Droid repository. First Aid (Premiers Secours), by the International Federation of Red Cross and Red Crescent Societies (IFRC), bitchat (public domain), Merlin Bird ID (Cornell Lab of Ornithology), Seek (iNaturalist) and SkyView Lite (Terminal Eleven) are installed from Google Play.

The lightning distance follows [info.gouv.fr](https://www.info.gouv.fr/actualite/orages-comment-se-proteger) and the [RMI](https://www.meteo.be/fr/infos/actualite/comment-se-proteger-de-la-foudre).

## Licence

Offline is free software distributed under the GNU GPL version 3 licence: you may use, study, modify and redistribute it under the terms of that licence.

## Encyclopaedias

The articles of the medical encyclopaedia and of the self-reliance encyclopaedia come from the English Wikipedia; the few that have no English equivalent come from the French Wikipedia and are marked “(in French)”. They are distributed under the Creative Commons Attribution-ShareAlike 4.0 licence (CC BY-SA 4.0). Their authors are the contributors to Wikipedia, who are listed in the history of each article on en.wikipedia.org (fr.wikipedia.org for those in French).

Each article gives its Wikipedia title and the version used at the bottom of the page. Tables, images, notes and references have been removed. The word “modified” marks an article in which a passage has been corrected. An “Offline note” is not part of the Wikipedia text: it gives official French advice, with its source.

## Maps

The map and contour lines of the Map tool come from IGN (Plan IGN, Courbes de niveau), under the Etalab Licence Ouverte. The addresses searched for come from the Base Adresse Nationale, under the Etalab Licence Ouverte. The map is drawn with MapLibre GL JS, free software under the BSD licence. Translation uses the Firefox translation engine (Mozilla, Bergamot project), free software under the MPL 2.0 licence, and its language models; in English, it also translates the weather warning text and the recall reasons of the National watch, on the phone. The known values of the official alerts (Géorisques, VigiEau, RappelConso) were translated by Offline: only the French text is official. Reading text from photos uses Tesseract and Tesseract.js, free software under the Apache 2.0 licence, and their language data.

## Sky

The stars, outlines and names of the constellations in the Sky tool come from [d3-celestial](https://github.com/ofrohn/d3-celestial), © 2015 Olaf Frohn, under the BSD licence (3 clauses); the stars come from the Hipparcos catalogue (XHIP, Anderson and Francis, 2012), and the outlines, names and boundaries of the constellations from the International Astronomical Union. The position of the planets uses the approximate orbital elements published by JPL (NASA), and that of the sun and moon uses classical astronomy formulas (J. Meeus). d3-celestial licence:

> Copyright (c) 2015, Olaf Frohn. All rights reserved.
>
> Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:
>
> 1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.
> 2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.
> 3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.
>
> THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

## Font

The Atkinson Hyperlegible Next font is © 2020-2024 The Atkinson Hyperlegible Next Project Authors (Braille Institute of America), distributed under the SIL Open Font License 1.1 (text included in the app, `fonts/OFL.txt`).

The headings are in Noto Serif, © 2022 The Noto Project Authors, reduced to the characters used in French and distributed under the SIL Open Font License 1.1 (text included in the app, `fonts/OFL-NotoSerif.txt`).

## Icons

The icons come from [Remix Icon](https://remixicon.com/) 4.5.0, © Remix Design, under the Apache 2.0 licence. Those for the torch, spirit level, Morse code, emergency kit, weather and some places (tap, shower, toilets, stream, water tower, dam, mill, bridge, vet) are drawn for Offline in the same style.

## Disclaimer

This manual is an information document. It does not replace first aid training, the advice of a doctor or the instructions of the authorities. In an emergency, call **112**.

## Medical disclaimer

The information in Offline is provided for information only. It has not been reviewed by a health professional. It does not replace medical advice, diagnosis or treatment.

Always see a doctor. In an emergency, call 112.

You use this information at your own risk. To the extent permitted by law, the publisher of Offline cannot under any circumstances be held liable for the consequences of its use.

Version {{VERSION}}
