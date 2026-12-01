import type { SyncContext, SyncSource } from '../types';
import {
  COLLEGE_CLASSES,
  UNIVERSITY_CLASSES,
  createWikidataHigherEdSource,
  lastRowCount,
  sparql,
  type WikidataCountryConfig,
} from './wikidata-higher-ed';

/**
 * Colleges and universities of every country in the world not covered by a dedicated source, from
 * Wikidata (CC0). One source per continent runs its countries one after the
 * other; a country that fails is reported and the run continues. States /
 * provinces (first-level ISO 3166-2) are read from Wikidata too.
 *
 * WIKIDATA_COUNTRIES=FR,DE limits a run to some countries (CLI / GitHub Actions).
 * Countries that end up with institutions are switched on (is_active).
 */

type Continent = 'AF' | 'EU' | 'NA' | 'SA' | 'AS' | 'OC';

interface CountryEntry {
  iso2: string;
  qid: string;
  iso3: string;
  num: string;
  name: string;
  continent: Continent;
  m49: string;
  languages: string[];
}

const REGION_NAMES: Record<string, string> = {
  '030': 'Eastern Asia',
  '034': 'Southern Asia',
  '035': 'South-eastern Asia',
  '143': 'Central Asia',
  '053': 'Australia and New Zealand',
  '054': 'Melanesia',
  '057': 'Micronesia',
  '061': 'Polynesia',
  '005': 'South America',
  '013': 'Central America',
  '029': 'Caribbean',
  '011': 'Western Africa',
  '014': 'Eastern Africa',
  '015': 'Northern Africa',
  '017': 'Middle Africa',
  '018': 'Southern Africa',
  '039': 'Southern Europe',
  '145': 'Western Asia',
  '151': 'Eastern Europe',
  '154': 'Northern Europe',
  '155': 'Western Europe',
};

/**
 * Wikidata ids checked against ISO 3166-1 codes (P297) on 2026-11-29.
 * Netherlands: Q55 (the country institutions are tagged with), not the Kingdom (Q29999).
 * Cyprus is listed with Europe (EU member) under the UN region Western Asia.
 */
const COUNTRIES: CountryEntry[] = [
  { iso2: 'DZ', qid: 'Q262', iso3: 'DZA', num: '012', name: 'Algeria', continent: 'AF', m49: '015', languages: ['en', 'ar', 'fr', 'mul'] },
  { iso2: 'LY', qid: 'Q1016', iso3: 'LBY', num: '434', name: 'Libya', continent: 'AF', m49: '015', languages: ['en', 'ar', 'mul'] },
  { iso2: 'MA', qid: 'Q1028', iso3: 'MAR', num: '504', name: 'Morocco', continent: 'AF', m49: '015', languages: ['en', 'fr', 'ar', 'mul'] },
  { iso2: 'SD', qid: 'Q1049', iso3: 'SDN', num: '729', name: 'Sudan', continent: 'AF', m49: '015', languages: ['en', 'ar', 'mul'] },
  { iso2: 'TN', qid: 'Q948', iso3: 'TUN', num: '788', name: 'Tunisia', continent: 'AF', m49: '015', languages: ['en', 'fr', 'ar', 'mul'] },
  { iso2: 'EG', qid: 'Q79', iso3: 'EGY', num: '818', name: 'Egypt', continent: 'AF', m49: '015', languages: ['en', 'ar', 'mul'] },
  { iso2: 'BJ', qid: 'Q962', iso3: 'BEN', num: '204', name: 'Benin', continent: 'AF', m49: '011', languages: ['en', 'fr', 'mul'] },
  { iso2: 'BF', qid: 'Q965', iso3: 'BFA', num: '854', name: 'Burkina Faso', continent: 'AF', m49: '011', languages: ['en', 'fr', 'mul'] },
  { iso2: 'CV', qid: 'Q1011', iso3: 'CPV', num: '132', name: 'Cape Verde', continent: 'AF', m49: '011', languages: ['en', 'pt', 'mul'] },
  { iso2: 'CI', qid: 'Q1008', iso3: 'CIV', num: '384', name: 'Ivory Coast', continent: 'AF', m49: '011', languages: ['en', 'fr', 'mul'] },
  { iso2: 'GM', qid: 'Q1005', iso3: 'GMB', num: '270', name: 'The Gambia', continent: 'AF', m49: '011', languages: ['en', 'mul'] },
  { iso2: 'GH', qid: 'Q117', iso3: 'GHA', num: '288', name: 'Ghana', continent: 'AF', m49: '011', languages: ['en', 'mul'] },
  { iso2: 'GN', qid: 'Q1006', iso3: 'GIN', num: '324', name: 'Guinea', continent: 'AF', m49: '011', languages: ['en', 'fr', 'mul'] },
  { iso2: 'GW', qid: 'Q1007', iso3: 'GNB', num: '624', name: 'Guinea-Bissau', continent: 'AF', m49: '011', languages: ['en', 'pt', 'mul'] },
  { iso2: 'LR', qid: 'Q1014', iso3: 'LBR', num: '430', name: 'Liberia', continent: 'AF', m49: '011', languages: ['en', 'mul'] },
  { iso2: 'ML', qid: 'Q912', iso3: 'MLI', num: '466', name: 'Mali', continent: 'AF', m49: '011', languages: ['en', 'fr', 'mul'] },
  { iso2: 'MR', qid: 'Q1025', iso3: 'MRT', num: '478', name: 'Mauritania', continent: 'AF', m49: '011', languages: ['en', 'fr', 'ar', 'mul'] },
  { iso2: 'NE', qid: 'Q1032', iso3: 'NER', num: '562', name: 'Niger', continent: 'AF', m49: '011', languages: ['en', 'fr', 'mul'] },
  { iso2: 'SN', qid: 'Q1041', iso3: 'SEN', num: '686', name: 'Senegal', continent: 'AF', m49: '011', languages: ['en', 'fr', 'mul'] },
  { iso2: 'SL', qid: 'Q1044', iso3: 'SLE', num: '694', name: 'Sierra Leone', continent: 'AF', m49: '011', languages: ['en', 'mul'] },
  { iso2: 'TG', qid: 'Q945', iso3: 'TGO', num: '768', name: 'Togo', continent: 'AF', m49: '011', languages: ['en', 'fr', 'mul'] },
  { iso2: 'NG', qid: 'Q1033', iso3: 'NGA', num: '566', name: 'Nigeria', continent: 'AF', m49: '011', languages: ['en', 'mul'] },
  { iso2: 'AO', qid: 'Q916', iso3: 'AGO', num: '024', name: 'Angola', continent: 'AF', m49: '017', languages: ['en', 'pt', 'mul'] },
  { iso2: 'CM', qid: 'Q1009', iso3: 'CMR', num: '120', name: 'Cameroon', continent: 'AF', m49: '017', languages: ['en', 'fr', 'mul'] },
  { iso2: 'CF', qid: 'Q929', iso3: 'CAF', num: '140', name: 'Central African Republic', continent: 'AF', m49: '017', languages: ['en', 'fr', 'mul'] },
  { iso2: 'TD', qid: 'Q657', iso3: 'TCD', num: '148', name: 'Chad', continent: 'AF', m49: '017', languages: ['en', 'fr', 'ar', 'mul'] },
  { iso2: 'CG', qid: 'Q971', iso3: 'COG', num: '178', name: 'Republic of the Congo', continent: 'AF', m49: '017', languages: ['en', 'fr', 'mul'] },
  { iso2: 'CD', qid: 'Q974', iso3: 'COD', num: '180', name: 'Democratic Republic of the Congo', continent: 'AF', m49: '017', languages: ['en', 'fr', 'mul'] },
  { iso2: 'GQ', qid: 'Q983', iso3: 'GNQ', num: '226', name: 'Equatorial Guinea', continent: 'AF', m49: '017', languages: ['en', 'es', 'fr', 'mul'] },
  { iso2: 'GA', qid: 'Q1000', iso3: 'GAB', num: '266', name: 'Gabon', continent: 'AF', m49: '017', languages: ['en', 'fr', 'mul'] },
  { iso2: 'ST', qid: 'Q1039', iso3: 'STP', num: '678', name: 'São Tomé and Príncipe', continent: 'AF', m49: '017', languages: ['en', 'pt', 'mul'] },
  { iso2: 'BI', qid: 'Q967', iso3: 'BDI', num: '108', name: 'Burundi', continent: 'AF', m49: '014', languages: ['en', 'fr', 'mul'] },
  { iso2: 'KM', qid: 'Q970', iso3: 'COM', num: '174', name: 'Comoros', continent: 'AF', m49: '014', languages: ['en', 'fr', 'mul'] },
  { iso2: 'DJ', qid: 'Q977', iso3: 'DJI', num: '262', name: 'Djibouti', continent: 'AF', m49: '014', languages: ['en', 'fr', 'mul'] },
  { iso2: 'ER', qid: 'Q986', iso3: 'ERI', num: '232', name: 'Eritrea', continent: 'AF', m49: '014', languages: ['en', 'mul'] },
  { iso2: 'ET', qid: 'Q115', iso3: 'ETH', num: '231', name: 'Ethiopia', continent: 'AF', m49: '014', languages: ['en', 'am', 'mul'] },
  { iso2: 'KE', qid: 'Q114', iso3: 'KEN', num: '404', name: 'Kenya', continent: 'AF', m49: '014', languages: ['en', 'sw', 'mul'] },
  { iso2: 'MG', qid: 'Q1019', iso3: 'MDG', num: '450', name: 'Madagascar', continent: 'AF', m49: '014', languages: ['en', 'fr', 'mg', 'mul'] },
  { iso2: 'MW', qid: 'Q1020', iso3: 'MWI', num: '454', name: 'Malawi', continent: 'AF', m49: '014', languages: ['en', 'mul'] },
  { iso2: 'MU', qid: 'Q1027', iso3: 'MUS', num: '480', name: 'Mauritius', continent: 'AF', m49: '014', languages: ['en', 'fr', 'mul'] },
  { iso2: 'MZ', qid: 'Q1029', iso3: 'MOZ', num: '508', name: 'Mozambique', continent: 'AF', m49: '014', languages: ['en', 'pt', 'mul'] },
  { iso2: 'RW', qid: 'Q1037', iso3: 'RWA', num: '646', name: 'Rwanda', continent: 'AF', m49: '014', languages: ['en', 'fr', 'rw', 'mul'] },
  { iso2: 'SC', qid: 'Q1042', iso3: 'SYC', num: '690', name: 'Seychelles', continent: 'AF', m49: '014', languages: ['en', 'fr', 'mul'] },
  { iso2: 'SO', qid: 'Q1045', iso3: 'SOM', num: '706', name: 'Somalia', continent: 'AF', m49: '014', languages: ['en', 'so', 'ar', 'mul'] },
  { iso2: 'SS', qid: 'Q958', iso3: 'SSD', num: '728', name: 'South Sudan', continent: 'AF', m49: '014', languages: ['en', 'mul'] },
  { iso2: 'TZ', qid: 'Q924', iso3: 'TZA', num: '834', name: 'Tanzania', continent: 'AF', m49: '014', languages: ['en', 'sw', 'mul'] },
  { iso2: 'UG', qid: 'Q1036', iso3: 'UGA', num: '800', name: 'Uganda', continent: 'AF', m49: '014', languages: ['en', 'mul'] },
  { iso2: 'ZM', qid: 'Q953', iso3: 'ZMB', num: '894', name: 'Zambia', continent: 'AF', m49: '014', languages: ['en', 'mul'] },
  { iso2: 'ZW', qid: 'Q954', iso3: 'ZWE', num: '716', name: 'Zimbabwe', continent: 'AF', m49: '014', languages: ['en', 'mul'] },
  { iso2: 'BW', qid: 'Q963', iso3: 'BWA', num: '072', name: 'Botswana', continent: 'AF', m49: '018', languages: ['en', 'mul'] },
  { iso2: 'SZ', qid: 'Q1050', iso3: 'SWZ', num: '748', name: 'Eswatini', continent: 'AF', m49: '018', languages: ['en', 'mul'] },
  { iso2: 'LS', qid: 'Q1013', iso3: 'LSO', num: '426', name: 'Lesotho', continent: 'AF', m49: '018', languages: ['en', 'mul'] },
  { iso2: 'NA', qid: 'Q1030', iso3: 'NAM', num: '516', name: 'Namibia', continent: 'AF', m49: '018', languages: ['en', 'mul'] },
  { iso2: 'ZA', qid: 'Q258', iso3: 'ZAF', num: '710', name: 'South Africa', continent: 'AF', m49: '018', languages: ['en', 'af', 'mul'] },
  { iso2: 'DK', qid: 'Q35', iso3: 'DNK', num: '208', name: 'Denmark', continent: 'EU', m49: '154', languages: ['en', 'da', 'mul'] },
  { iso2: 'EE', qid: 'Q191', iso3: 'EST', num: '233', name: 'Estonia', continent: 'EU', m49: '154', languages: ['en', 'et', 'mul'] },
  { iso2: 'FI', qid: 'Q33', iso3: 'FIN', num: '246', name: 'Finland', continent: 'EU', m49: '154', languages: ['en', 'fi', 'sv', 'mul'] },
  { iso2: 'IS', qid: 'Q189', iso3: 'ISL', num: '352', name: 'Iceland', continent: 'EU', m49: '154', languages: ['en', 'is', 'mul'] },
  { iso2: 'IE', qid: 'Q27', iso3: 'IRL', num: '372', name: 'Ireland', continent: 'EU', m49: '154', languages: ['en', 'ga', 'mul'] },
  { iso2: 'LV', qid: 'Q211', iso3: 'LVA', num: '428', name: 'Latvia', continent: 'EU', m49: '154', languages: ['en', 'lv', 'mul'] },
  { iso2: 'LT', qid: 'Q37', iso3: 'LTU', num: '440', name: 'Lithuania', continent: 'EU', m49: '154', languages: ['en', 'lt', 'mul'] },
  { iso2: 'NO', qid: 'Q20', iso3: 'NOR', num: '578', name: 'Norway', continent: 'EU', m49: '154', languages: ['en', 'nb', 'nn', 'mul'] },
  { iso2: 'SE', qid: 'Q34', iso3: 'SWE', num: '752', name: 'Sweden', continent: 'EU', m49: '154', languages: ['en', 'sv', 'mul'] },
  { iso2: 'GB', qid: 'Q145', iso3: 'GBR', num: '826', name: 'United Kingdom', continent: 'EU', m49: '154', languages: ['en', 'mul'] },
  { iso2: 'AT', qid: 'Q40', iso3: 'AUT', num: '040', name: 'Austria', continent: 'EU', m49: '155', languages: ['en', 'de', 'mul'] },
  { iso2: 'BE', qid: 'Q31', iso3: 'BEL', num: '056', name: 'Belgium', continent: 'EU', m49: '155', languages: ['en', 'nl', 'fr', 'de', 'mul'] },
  { iso2: 'FR', qid: 'Q142', iso3: 'FRA', num: '250', name: 'France', continent: 'EU', m49: '155', languages: ['en', 'fr', 'mul'] },
  { iso2: 'DE', qid: 'Q183', iso3: 'DEU', num: '276', name: 'Germany', continent: 'EU', m49: '155', languages: ['en', 'de', 'mul'] },
  { iso2: 'LI', qid: 'Q347', iso3: 'LIE', num: '438', name: 'Liechtenstein', continent: 'EU', m49: '155', languages: ['en', 'de', 'mul'] },
  { iso2: 'LU', qid: 'Q32', iso3: 'LUX', num: '442', name: 'Luxembourg', continent: 'EU', m49: '155', languages: ['en', 'fr', 'de', 'lb', 'mul'] },
  { iso2: 'MC', qid: 'Q235', iso3: 'MCO', num: '492', name: 'Monaco', continent: 'EU', m49: '155', languages: ['en', 'fr', 'mul'] },
  { iso2: 'NL', qid: 'Q55', iso3: 'NLD', num: '528', name: 'Netherlands', continent: 'EU', m49: '155', languages: ['en', 'nl', 'mul'] },
  { iso2: 'CH', qid: 'Q39', iso3: 'CHE', num: '756', name: 'Switzerland', continent: 'EU', m49: '155', languages: ['en', 'de', 'fr', 'it', 'mul'] },
  { iso2: 'BY', qid: 'Q184', iso3: 'BLR', num: '112', name: 'Belarus', continent: 'EU', m49: '151', languages: ['en', 'be', 'ru', 'mul'] },
  { iso2: 'BG', qid: 'Q219', iso3: 'BGR', num: '100', name: 'Bulgaria', continent: 'EU', m49: '151', languages: ['en', 'bg', 'mul'] },
  { iso2: 'CZ', qid: 'Q213', iso3: 'CZE', num: '203', name: 'Czech Republic', continent: 'EU', m49: '151', languages: ['en', 'cs', 'mul'] },
  { iso2: 'HU', qid: 'Q28', iso3: 'HUN', num: '348', name: 'Hungary', continent: 'EU', m49: '151', languages: ['en', 'hu', 'mul'] },
  { iso2: 'MD', qid: 'Q217', iso3: 'MDA', num: '498', name: 'Moldova', continent: 'EU', m49: '151', languages: ['en', 'ro', 'mul'] },
  { iso2: 'PL', qid: 'Q36', iso3: 'POL', num: '616', name: 'Poland', continent: 'EU', m49: '151', languages: ['en', 'pl', 'mul'] },
  { iso2: 'RO', qid: 'Q218', iso3: 'ROU', num: '642', name: 'Romania', continent: 'EU', m49: '151', languages: ['en', 'ro', 'mul'] },
  { iso2: 'RU', qid: 'Q159', iso3: 'RUS', num: '643', name: 'Russia', continent: 'EU', m49: '151', languages: ['en', 'ru', 'mul'] },
  { iso2: 'SK', qid: 'Q214', iso3: 'SVK', num: '703', name: 'Slovakia', continent: 'EU', m49: '151', languages: ['en', 'sk', 'mul'] },
  { iso2: 'UA', qid: 'Q212', iso3: 'UKR', num: '804', name: 'Ukraine', continent: 'EU', m49: '151', languages: ['en', 'uk', 'mul'] },
  { iso2: 'AL', qid: 'Q222', iso3: 'ALB', num: '008', name: 'Albania', continent: 'EU', m49: '039', languages: ['en', 'sq', 'mul'] },
  { iso2: 'AD', qid: 'Q228', iso3: 'AND', num: '020', name: 'Andorra', continent: 'EU', m49: '039', languages: ['en', 'ca', 'mul'] },
  { iso2: 'BA', qid: 'Q225', iso3: 'BIH', num: '070', name: 'Bosnia and Herzegovina', continent: 'EU', m49: '039', languages: ['en', 'bs', 'hr', 'sr', 'mul'] },
  { iso2: 'HR', qid: 'Q224', iso3: 'HRV', num: '191', name: 'Croatia', continent: 'EU', m49: '039', languages: ['en', 'hr', 'mul'] },
  { iso2: 'GR', qid: 'Q41', iso3: 'GRC', num: '300', name: 'Greece', continent: 'EU', m49: '039', languages: ['en', 'el', 'mul'] },
  { iso2: 'IT', qid: 'Q38', iso3: 'ITA', num: '380', name: 'Italy', continent: 'EU', m49: '039', languages: ['en', 'it', 'mul'] },
  { iso2: 'MT', qid: 'Q233', iso3: 'MLT', num: '470', name: 'Malta', continent: 'EU', m49: '039', languages: ['en', 'mt', 'mul'] },
  { iso2: 'ME', qid: 'Q236', iso3: 'MNE', num: '499', name: 'Montenegro', continent: 'EU', m49: '039', languages: ['en', 'sr', 'mul'] },
  { iso2: 'MK', qid: 'Q221', iso3: 'MKD', num: '807', name: 'North Macedonia', continent: 'EU', m49: '039', languages: ['en', 'mk', 'mul'] },
  { iso2: 'PT', qid: 'Q45', iso3: 'PRT', num: '620', name: 'Portugal', continent: 'EU', m49: '039', languages: ['en', 'pt', 'mul'] },
  { iso2: 'SM', qid: 'Q238', iso3: 'SMR', num: '674', name: 'San Marino', continent: 'EU', m49: '039', languages: ['en', 'it', 'mul'] },
  { iso2: 'RS', qid: 'Q403', iso3: 'SRB', num: '688', name: 'Serbia', continent: 'EU', m49: '039', languages: ['en', 'sr', 'mul'] },
  { iso2: 'SI', qid: 'Q215', iso3: 'SVN', num: '705', name: 'Slovenia', continent: 'EU', m49: '039', languages: ['en', 'sl', 'mul'] },
  { iso2: 'ES', qid: 'Q29', iso3: 'ESP', num: '724', name: 'Spain', continent: 'EU', m49: '039', languages: ['en', 'es', 'mul'] },
  { iso2: 'VA', qid: 'Q237', iso3: 'VAT', num: '336', name: 'Vatican City', continent: 'EU', m49: '039', languages: ['en', 'it', 'mul'] },
  { iso2: 'BZ', qid: 'Q242', iso3: 'BLZ', num: '084', name: 'Belize', continent: 'NA', m49: '013', languages: ['en', 'mul'] },
  { iso2: 'CR', qid: 'Q800', iso3: 'CRI', num: '188', name: 'Costa Rica', continent: 'NA', m49: '013', languages: ['en', 'es', 'mul'] },
  { iso2: 'SV', qid: 'Q792', iso3: 'SLV', num: '222', name: 'El Salvador', continent: 'NA', m49: '013', languages: ['en', 'es', 'mul'] },
  { iso2: 'GT', qid: 'Q774', iso3: 'GTM', num: '320', name: 'Guatemala', continent: 'NA', m49: '013', languages: ['en', 'es', 'mul'] },
  { iso2: 'HN', qid: 'Q783', iso3: 'HND', num: '340', name: 'Honduras', continent: 'NA', m49: '013', languages: ['en', 'es', 'mul'] },
  { iso2: 'NI', qid: 'Q811', iso3: 'NIC', num: '558', name: 'Nicaragua', continent: 'NA', m49: '013', languages: ['en', 'es', 'mul'] },
  { iso2: 'PA', qid: 'Q804', iso3: 'PAN', num: '591', name: 'Panama', continent: 'NA', m49: '013', languages: ['en', 'es', 'mul'] },
  { iso2: 'AG', qid: 'Q781', iso3: 'ATG', num: '028', name: 'Antigua and Barbuda', continent: 'NA', m49: '029', languages: ['en', 'mul'] },
  { iso2: 'BS', qid: 'Q778', iso3: 'BHS', num: '044', name: 'Bahamas', continent: 'NA', m49: '029', languages: ['en', 'mul'] },
  { iso2: 'BB', qid: 'Q244', iso3: 'BRB', num: '052', name: 'Barbados', continent: 'NA', m49: '029', languages: ['en', 'mul'] },
  { iso2: 'CU', qid: 'Q241', iso3: 'CUB', num: '192', name: 'Cuba', continent: 'NA', m49: '029', languages: ['en', 'es', 'mul'] },
  { iso2: 'DM', qid: 'Q784', iso3: 'DMA', num: '212', name: 'Dominica', continent: 'NA', m49: '029', languages: ['en', 'mul'] },
  { iso2: 'DO', qid: 'Q786', iso3: 'DOM', num: '214', name: 'Dominican Republic', continent: 'NA', m49: '029', languages: ['en', 'es', 'mul'] },
  { iso2: 'GD', qid: 'Q769', iso3: 'GRD', num: '308', name: 'Grenada', continent: 'NA', m49: '029', languages: ['en', 'mul'] },
  { iso2: 'HT', qid: 'Q790', iso3: 'HTI', num: '332', name: 'Haiti', continent: 'NA', m49: '029', languages: ['en', 'fr', 'ht', 'mul'] },
  { iso2: 'JM', qid: 'Q766', iso3: 'JAM', num: '388', name: 'Jamaica', continent: 'NA', m49: '029', languages: ['en', 'mul'] },
  { iso2: 'KN', qid: 'Q763', iso3: 'KNA', num: '659', name: 'Saint Kitts and Nevis', continent: 'NA', m49: '029', languages: ['en', 'mul'] },
  { iso2: 'LC', qid: 'Q760', iso3: 'LCA', num: '662', name: 'Saint Lucia', continent: 'NA', m49: '029', languages: ['en', 'mul'] },
  { iso2: 'VC', qid: 'Q757', iso3: 'VCT', num: '670', name: 'Saint Vincent and the Grenadines', continent: 'NA', m49: '029', languages: ['en', 'mul'] },
  { iso2: 'TT', qid: 'Q754', iso3: 'TTO', num: '780', name: 'Trinidad and Tobago', continent: 'NA', m49: '029', languages: ['en', 'mul'] },
  { iso2: 'AR', qid: 'Q414', iso3: 'ARG', num: '032', name: 'Argentina', continent: 'SA', m49: '005', languages: ['en', 'es', 'mul'] },
  { iso2: 'BO', qid: 'Q750', iso3: 'BOL', num: '068', name: 'Bolivia', continent: 'SA', m49: '005', languages: ['en', 'es', 'mul'] },
  { iso2: 'BR', qid: 'Q155', iso3: 'BRA', num: '076', name: 'Brazil', continent: 'SA', m49: '005', languages: ['en', 'pt', 'mul'] },
  { iso2: 'CL', qid: 'Q298', iso3: 'CHL', num: '152', name: 'Chile', continent: 'SA', m49: '005', languages: ['en', 'es', 'mul'] },
  { iso2: 'CO', qid: 'Q739', iso3: 'COL', num: '170', name: 'Colombia', continent: 'SA', m49: '005', languages: ['en', 'es', 'mul'] },
  { iso2: 'EC', qid: 'Q736', iso3: 'ECU', num: '218', name: 'Ecuador', continent: 'SA', m49: '005', languages: ['en', 'es', 'mul'] },
  { iso2: 'GY', qid: 'Q734', iso3: 'GUY', num: '328', name: 'Guyana', continent: 'SA', m49: '005', languages: ['en', 'mul'] },
  { iso2: 'PY', qid: 'Q733', iso3: 'PRY', num: '600', name: 'Paraguay', continent: 'SA', m49: '005', languages: ['en', 'es', 'mul'] },
  { iso2: 'PE', qid: 'Q419', iso3: 'PER', num: '604', name: 'Peru', continent: 'SA', m49: '005', languages: ['en', 'es', 'mul'] },
  { iso2: 'SR', qid: 'Q730', iso3: 'SUR', num: '740', name: 'Suriname', continent: 'SA', m49: '005', languages: ['en', 'nl', 'mul'] },
  { iso2: 'UY', qid: 'Q77', iso3: 'URY', num: '858', name: 'Uruguay', continent: 'SA', m49: '005', languages: ['en', 'es', 'mul'] },
  { iso2: 'VE', qid: 'Q717', iso3: 'VEN', num: '862', name: 'Venezuela', continent: 'SA', m49: '005', languages: ['en', 'es', 'mul'] },
  { iso2: 'CN', qid: 'Q148', iso3: 'CHN', num: '156', name: 'China', continent: 'AS', m49: '030', languages: ['en', 'zh', 'zh-hans', 'mul'] },
  { iso2: 'JP', qid: 'Q17', iso3: 'JPN', num: '392', name: 'Japan', continent: 'AS', m49: '030', languages: ['en', 'ja', 'mul'] },
  { iso2: 'KP', qid: 'Q423', iso3: 'PRK', num: '408', name: 'North Korea', continent: 'AS', m49: '030', languages: ['en', 'ko', 'mul'] },
  { iso2: 'KR', qid: 'Q884', iso3: 'KOR', num: '410', name: 'South Korea', continent: 'AS', m49: '030', languages: ['en', 'ko', 'mul'] },
  { iso2: 'MN', qid: 'Q711', iso3: 'MNG', num: '496', name: 'Mongolia', continent: 'AS', m49: '030', languages: ['en', 'mn', 'mul'] },
  { iso2: 'TW', qid: 'Q865', iso3: 'TWN', num: '158', name: 'Taiwan', continent: 'AS', m49: '030', languages: ['en', 'zh-hant', 'zh', 'mul'] },
  { iso2: 'AF', qid: 'Q889', iso3: 'AFG', num: '004', name: 'Afghanistan', continent: 'AS', m49: '034', languages: ['en', 'fa', 'ps', 'mul'] },
  { iso2: 'BD', qid: 'Q902', iso3: 'BGD', num: '050', name: 'Bangladesh', continent: 'AS', m49: '034', languages: ['en', 'bn', 'mul'] },
  { iso2: 'BT', qid: 'Q917', iso3: 'BTN', num: '064', name: 'Bhutan', continent: 'AS', m49: '034', languages: ['en', 'dz', 'mul'] },
  { iso2: 'IR', qid: 'Q794', iso3: 'IRN', num: '364', name: 'Iran', continent: 'AS', m49: '034', languages: ['en', 'fa', 'mul'] },
  { iso2: 'MV', qid: 'Q826', iso3: 'MDV', num: '462', name: 'Maldives', continent: 'AS', m49: '034', languages: ['en', 'dv', 'mul'] },
  { iso2: 'NP', qid: 'Q837', iso3: 'NPL', num: '524', name: 'Nepal', continent: 'AS', m49: '034', languages: ['en', 'ne', 'mul'] },
  { iso2: 'PK', qid: 'Q843', iso3: 'PAK', num: '586', name: 'Pakistan', continent: 'AS', m49: '034', languages: ['en', 'ur', 'mul'] },
  { iso2: 'LK', qid: 'Q854', iso3: 'LKA', num: '144', name: 'Sri Lanka', continent: 'AS', m49: '034', languages: ['en', 'si', 'ta', 'mul'] },
  { iso2: 'BN', qid: 'Q921', iso3: 'BRN', num: '096', name: 'Brunei', continent: 'AS', m49: '035', languages: ['en', 'ms', 'mul'] },
  { iso2: 'KH', qid: 'Q424', iso3: 'KHM', num: '116', name: 'Cambodia', continent: 'AS', m49: '035', languages: ['en', 'km', 'mul'] },
  { iso2: 'ID', qid: 'Q252', iso3: 'IDN', num: '360', name: 'Indonesia', continent: 'AS', m49: '035', languages: ['en', 'id', 'mul'] },
  { iso2: 'LA', qid: 'Q819', iso3: 'LAO', num: '418', name: 'Laos', continent: 'AS', m49: '035', languages: ['en', 'lo', 'mul'] },
  { iso2: 'MY', qid: 'Q833', iso3: 'MYS', num: '458', name: 'Malaysia', continent: 'AS', m49: '035', languages: ['en', 'ms', 'mul'] },
  { iso2: 'MM', qid: 'Q836', iso3: 'MMR', num: '104', name: 'Myanmar', continent: 'AS', m49: '035', languages: ['en', 'my', 'mul'] },
  { iso2: 'PH', qid: 'Q928', iso3: 'PHL', num: '608', name: 'Philippines', continent: 'AS', m49: '035', languages: ['en', 'tl', 'mul'] },
  { iso2: 'SG', qid: 'Q334', iso3: 'SGP', num: '702', name: 'Singapore', continent: 'AS', m49: '035', languages: ['en', 'zh', 'ms', 'mul'] },
  { iso2: 'TH', qid: 'Q869', iso3: 'THA', num: '764', name: 'Thailand', continent: 'AS', m49: '035', languages: ['en', 'th', 'mul'] },
  { iso2: 'TL', qid: 'Q574', iso3: 'TLS', num: '626', name: 'Timor-Leste', continent: 'AS', m49: '035', languages: ['en', 'pt', 'mul'] },
  { iso2: 'VN', qid: 'Q881', iso3: 'VNM', num: '704', name: 'Vietnam', continent: 'AS', m49: '035', languages: ['en', 'vi', 'mul'] },
  { iso2: 'KZ', qid: 'Q232', iso3: 'KAZ', num: '398', name: 'Kazakhstan', continent: 'AS', m49: '143', languages: ['en', 'kk', 'ru', 'mul'] },
  { iso2: 'KG', qid: 'Q813', iso3: 'KGZ', num: '417', name: 'Kyrgyzstan', continent: 'AS', m49: '143', languages: ['en', 'ky', 'ru', 'mul'] },
  { iso2: 'TJ', qid: 'Q863', iso3: 'TJK', num: '762', name: 'Tajikistan', continent: 'AS', m49: '143', languages: ['en', 'tg', 'ru', 'mul'] },
  { iso2: 'TM', qid: 'Q874', iso3: 'TKM', num: '795', name: 'Turkmenistan', continent: 'AS', m49: '143', languages: ['en', 'tk', 'ru', 'mul'] },
  { iso2: 'UZ', qid: 'Q265', iso3: 'UZB', num: '860', name: 'Uzbekistan', continent: 'AS', m49: '143', languages: ['en', 'uz', 'ru', 'mul'] },
  { iso2: 'AM', qid: 'Q399', iso3: 'ARM', num: '051', name: 'Armenia', continent: 'AS', m49: '145', languages: ['en', 'hy', 'mul'] },
  { iso2: 'AZ', qid: 'Q227', iso3: 'AZE', num: '031', name: 'Azerbaijan', continent: 'AS', m49: '145', languages: ['en', 'az', 'mul'] },
  { iso2: 'BH', qid: 'Q398', iso3: 'BHR', num: '048', name: 'Bahrain', continent: 'AS', m49: '145', languages: ['en', 'ar', 'mul'] },
  { iso2: 'GE', qid: 'Q230', iso3: 'GEO', num: '268', name: 'Georgia', continent: 'AS', m49: '145', languages: ['en', 'ka', 'mul'] },
  { iso2: 'IQ', qid: 'Q796', iso3: 'IRQ', num: '368', name: 'Iraq', continent: 'AS', m49: '145', languages: ['en', 'ar', 'mul'] },
  { iso2: 'IL', qid: 'Q801', iso3: 'ISR', num: '376', name: 'Israel', continent: 'AS', m49: '145', languages: ['en', 'he', 'mul'] },
  { iso2: 'JO', qid: 'Q810', iso3: 'JOR', num: '400', name: 'Jordan', continent: 'AS', m49: '145', languages: ['en', 'ar', 'mul'] },
  { iso2: 'KW', qid: 'Q817', iso3: 'KWT', num: '414', name: 'Kuwait', continent: 'AS', m49: '145', languages: ['en', 'ar', 'mul'] },
  { iso2: 'LB', qid: 'Q822', iso3: 'LBN', num: '422', name: 'Lebanon', continent: 'AS', m49: '145', languages: ['en', 'ar', 'fr', 'mul'] },
  { iso2: 'OM', qid: 'Q842', iso3: 'OMN', num: '512', name: 'Oman', continent: 'AS', m49: '145', languages: ['en', 'ar', 'mul'] },
  { iso2: 'PS', qid: 'Q219060', iso3: 'PSE', num: '275', name: 'Palestine', continent: 'AS', m49: '145', languages: ['en', 'ar', 'mul'] },
  { iso2: 'QA', qid: 'Q846', iso3: 'QAT', num: '634', name: 'Qatar', continent: 'AS', m49: '145', languages: ['en', 'ar', 'mul'] },
  { iso2: 'SA', qid: 'Q851', iso3: 'SAU', num: '682', name: 'Saudi Arabia', continent: 'AS', m49: '145', languages: ['en', 'ar', 'mul'] },
  { iso2: 'SY', qid: 'Q858', iso3: 'SYR', num: '760', name: 'Syria', continent: 'AS', m49: '145', languages: ['en', 'ar', 'mul'] },
  { iso2: 'TR', qid: 'Q43', iso3: 'TUR', num: '792', name: 'Turkey', continent: 'AS', m49: '145', languages: ['en', 'tr', 'mul'] },
  { iso2: 'AE', qid: 'Q878', iso3: 'ARE', num: '784', name: 'United Arab Emirates', continent: 'AS', m49: '145', languages: ['en', 'ar', 'mul'] },
  { iso2: 'YE', qid: 'Q805', iso3: 'YEM', num: '887', name: 'Yemen', continent: 'AS', m49: '145', languages: ['en', 'ar', 'mul'] },
  { iso2: 'AU', qid: 'Q408', iso3: 'AUS', num: '036', name: 'Australia', continent: 'OC', m49: '053', languages: ['en', 'mul'] },
  { iso2: 'NZ', qid: 'Q664', iso3: 'NZL', num: '554', name: 'New Zealand', continent: 'OC', m49: '053', languages: ['en', 'mi', 'mul'] },
  { iso2: 'FJ', qid: 'Q712', iso3: 'FJI', num: '242', name: 'Fiji', continent: 'OC', m49: '054', languages: ['en', 'mul'] },
  { iso2: 'PG', qid: 'Q691', iso3: 'PNG', num: '598', name: 'Papua New Guinea', continent: 'OC', m49: '054', languages: ['en', 'mul'] },
  { iso2: 'SB', qid: 'Q685', iso3: 'SLB', num: '090', name: 'Solomon Islands', continent: 'OC', m49: '054', languages: ['en', 'mul'] },
  { iso2: 'VU', qid: 'Q686', iso3: 'VUT', num: '548', name: 'Vanuatu', continent: 'OC', m49: '054', languages: ['en', 'fr', 'mul'] },
  { iso2: 'FM', qid: 'Q702', iso3: 'FSM', num: '583', name: 'Micronesia', continent: 'OC', m49: '057', languages: ['en', 'mul'] },
  { iso2: 'KI', qid: 'Q710', iso3: 'KIR', num: '296', name: 'Kiribati', continent: 'OC', m49: '057', languages: ['en', 'mul'] },
  { iso2: 'MH', qid: 'Q709', iso3: 'MHL', num: '584', name: 'Marshall Islands', continent: 'OC', m49: '057', languages: ['en', 'mul'] },
  { iso2: 'NR', qid: 'Q697', iso3: 'NRU', num: '520', name: 'Nauru', continent: 'OC', m49: '057', languages: ['en', 'mul'] },
  { iso2: 'PW', qid: 'Q695', iso3: 'PLW', num: '585', name: 'Palau', continent: 'OC', m49: '057', languages: ['en', 'mul'] },
  { iso2: 'WS', qid: 'Q683', iso3: 'WSM', num: '882', name: 'Samoa', continent: 'OC', m49: '061', languages: ['en', 'sm', 'mul'] },
  { iso2: 'TO', qid: 'Q678', iso3: 'TON', num: '776', name: 'Tonga', continent: 'OC', m49: '061', languages: ['en', 'to', 'mul'] },
  { iso2: 'TV', qid: 'Q672', iso3: 'TUV', num: '798', name: 'Tuvalu', continent: 'OC', m49: '061', languages: ['en', 'mul'] },
  { iso2: 'CY', qid: 'Q229', iso3: 'CYP', num: '196', name: 'Cyprus', continent: 'EU', m49: '145', languages: ['en', 'el', 'tr', 'mul'] },
];

/** Countries that already have their own Wikidata source (kept as they are). */
const OWN_SOURCE = new Set(['EG', 'NG', 'US', 'CA', 'MX', 'IN']);

/** Extra institution types common in Europe and Africa (class ids checked against Wikidata). */
const EXTRA_UNIVERSITY_CLASSES = ['Q1767829', 'Q3551775', 'Q62078547']; // comprehensive university, university in France, public research university
const EXTRA_COLLEGE_CLASSES = [
  'Q1365560', // university of applied sciences
  'Q1143635', // business school
  'Q847027', // grande école
  'Q383092', // art academy
  'Q184644', // conservatory
  'Q3889692', // college of music
  'Q1384955', // veterinary school
  'Q963908', // private Hochschule
  'Q21028957', // Hochschule
  'Q627006', // normal school (teacher training)
  'Q3117363', // national higher engineering school
  'Q3578166', // École nationale supérieure
  'Q1542938', // grand établissement
  'Q10273077', // architecture school
  'Q917182', // military academy
];

/** "University" in the main languages of both continents: such college-class items count as universities. */
const UNIVERSITY_NAME =
  /(university|universit[éeàaäy]|universität|universidad|universidade|università|universiteit|universitet|uniwersytet|univerzit|egyetem|yliopisto|háskóli|πανεπιστήμιο|университет|університет|universitatea|universiteti|sveučilište|univerza|جامعة|universitas|universiti|üniversitesi|大学|대학교|دانشگاه|אוניברסיטת|มหาวิทยาลัย|đại học|विश्वविद्यालय)/i;

/** First-level subdivisions (P150) that have an ISO 3166-2 code; names already in the app win. */
async function subdivisionsOf(ctx: SyncContext, c: CountryEntry): Promise<Record<string, [string, string]>> {
  const local = c.languages.filter((l) => l !== 'en' && l !== 'mul');
  const label = `SERVICE wikibase:label { bd:serviceParam wikibase:language "${['en', 'mul', ...local].join(',')}". ?s rdfs:label ?name . }`;
  let rows = await sparql(`
SELECT ?iso ?name WHERE {
  wd:${c.qid} wdt:P150 ?s .
  ?s wdt:P300 ?iso .
  FILTER(STRSTARTS(?iso, "${c.iso2}-"))
  FILTER NOT EXISTS { ?s wdt:P576 [] }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "${['en', 'mul', ...local].join(',')}". ?s rdfs:label ?name . }
}`);
  // Some countries list units without ISO codes as their top level (Jamaica: counties,
  // while the codes are on the parishes): then take any coded unit of the country.
  if (rows.length < 2) {
    rows = await sparql(`
SELECT ?iso ?name WHERE {
  ?s wdt:P300 ?iso ; wdt:P17 wd:${c.qid} .
  FILTER(STRSTARTS(?iso, "${c.iso2}-"))
  FILTER NOT EXISTS { ?s wdt:P576 [] }
  ${label}
}`);
  }
  const { data: existing, error } = await ctx.db.schema('core').from('subdivisions').select('code, name, type').eq('country_iso2', c.iso2);
  if (error) throw new Error(`core.subdivisions: read failed: ${error.message}`);
  const out: Record<string, [string, string]> = {};
  const names = new Set<string>();
  for (const e of existing ?? []) {
    out[e.code] = [e.name, e.type ?? 'subdivision'];
    names.add(e.name.toLowerCase());
  }
  for (const r of rows) {
    const code = r.iso?.toUpperCase();
    const name = r.name;
    if (!code || !name || out[code] || !/^[A-Z]{2}-[A-Z0-9]{1,3}$/.test(code) || /^Q\d+$/.test(name)) continue;
    if (names.has(name.toLowerCase())) continue; // names are unique per country
    out[code] = [name, 'subdivision'];
    names.add(name.toLowerCase());
  }
  return out;
}

function configFor(c: CountryEntry, subdivisions: Record<string, [string, string]>): WikidataCountryConfig {
  return {
    key: `wd_${c.iso2.toLowerCase()}`,
    label: `${c.name}: colleges & universities (Wikidata)`,
    description: '',
    iso2: c.iso2,
    countryQid: c.qid,
    languages: c.languages,
    universityClasses: [...UNIVERSITY_CLASSES, ...EXTRA_UNIVERSITY_CLASSES],
    collegeClasses: [...COLLEGE_CLASSES, ...EXTRA_COLLEGE_CLASSES],
    universityNamePattern: UNIVERSITY_NAME,
    skipExistingNames: true,
    subdivisions,
    country: {
      iso3: c.iso3,
      isoNumeric: c.num,
      name: c.name,
      continentCode: c.continent,
      region: { m49: c.m49, name: REGION_NAMES[c.m49] },
    },
  };
}

function createRegionSource(key: string, continents: Continent[], label: string, description: string): SyncSource {
  return {
    key,
    writesInstitutions: true,
    label,
    description,
    async run(ctx: SyncContext) {
      const only = (process.env.WIKIDATA_COUNTRIES ?? '')
        .toUpperCase()
        .split(/[\s,]+/)
        .filter((x) => /^[A-Z]{2}$/.test(x));
      const list = COUNTRIES.filter((c) => continents.includes(c.continent) && !OWN_SOURCE.has(c.iso2) && (!only.length || only.includes(c.iso2)));
      const done: string[] = [];
      const failed: string[] = [];
      const empty: string[] = [];
      let total = 0;

      for (const [n, c] of list.entries()) {
        // Admin page runs have a time limit: stop between countries and say where.
        if (ctx.deadline && ctx.deadline - Date.now() < 120_000) {
          ctx.warn(
            `Time limit reached. Not yet run: ${list
              .slice(n)
              .map((x) => x.iso2)
              .join(', ')}. Run from GitHub Actions (no time limit), or set WIKIDATA_COUNTRIES.`,
          );
          break;
        }
        try {
          const cfg = configFor(c, await subdivisionsOf(ctx, c));
          lastRowCount.delete(c.iso2);
          await createWikidataHigherEdSource(cfg).run(ctx);
          const rows = lastRowCount.get(c.iso2) ?? 0;
          total += rows;
          if (rows > 0) {
            done.push(`${c.iso2} ${rows}`);
            if (!ctx.dryRun) {
              const { error } = await ctx.db.schema('core').from('countries').update({ is_active: true }).eq('iso2', c.iso2);
              if (error) ctx.warn(`${c.name}: could not switch the country on: ${error.message}`);
            }
          } else empty.push(c.iso2);
        } catch (err) {
          failed.push(c.iso2);
          ctx.warn(`${c.name}: ${err instanceof Error ? err.message : String(err)}`);
        }
      }

      ctx.warn(`${label}: ${total.toLocaleString('en')} institutions in ${done.length} countries (${done.join(', ')}).`);
      if (empty.length) ctx.warn(`No institutions found in Wikidata for: ${empty.join(', ')}.`);
      if (failed.length) ctx.warn(`Failed (Wikidata busy? run again with WIKIDATA_COUNTRIES): ${failed.join(', ')}.`);
    },
  };
}

export const europeWikidataSource = createRegionSource(
  'wd_europe',
  ['EU'],
  'Europe: colleges & universities, all countries (Wikidata)',
  'Universities, universities of applied sciences, grandes écoles, art and music academies and other higher education institutions in every European country, from Wikidata (CC0). About a minute per country (45 countries): run it from GitHub Actions.',
);

export const africaWikidataSource = createRegionSource(
  'wd_africa',
  ['AF'],
  'Africa: colleges & universities, all countries (Wikidata)',
  'Universities, polytechnics, colleges of education and other higher education institutions in every African country (Egypt and Nigeria have their own sources), from Wikidata (CC0). About a minute per country (52 countries): run it from GitHub Actions.',
);

export const americasWikidataSource = createRegionSource(
  'wd_americas',
  ['NA', 'SA'],
  'Americas: colleges & universities, Central & South America and the Caribbean (Wikidata)',
  'Universities and other higher education institutions in every country of Central America, the Caribbean and South America (the United States, Canada and Mexico keep their own sources), from Wikidata (CC0). About a minute per country (32 countries): run it from GitHub Actions.',
);

export const asiaWikidataSource = createRegionSource(
  'wd_asia',
  ['AS'],
  'Asia: colleges & universities, all countries (Wikidata)',
  'Universities and other higher education institutions in every Asian country (India keeps its official AISHE source), including the Middle East and Central Asia, from Wikidata (CC0). About a minute per country (48 countries; China, Japan and Indonesia take longer): run it from GitHub Actions.',
);

export const oceaniaWikidataSource = createRegionSource(
  'wd_oceania',
  ['OC'],
  'Oceania: colleges & universities, all countries (Wikidata)',
  'Universities and other higher education institutions in Australia, New Zealand and the Pacific island countries, from Wikidata (CC0). About 10 minutes (13 countries).',
);
