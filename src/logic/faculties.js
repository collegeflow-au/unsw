// Which faculty a degree and a course belong to. It decides which half of a double degree a course
// counts towards when it is only an elective.

// The first pattern is for programs and the second for courses. Science also counts courses that
// other faculties own, such as computing: see the "science courses" table of its Handbook pages.
const FACULTIES = [
  {
    name: "Business School",
    programs: /^(35|3964|3979|4501|4502|4520)/,
    courses: /^(ACCT|ACTL|COMM|ECON|FINS|INFS|MARK|MGMT|RISK|TABL)/,
  },
  {
    name: "arts, design and architecture",
    programs: /^(32|33|34|40|4504|4508|4509|4510|4516|452[1-9]|48)/,
    courses:
      /^(ADAD|ARCH|ARTS|BEIL|BENV|BLDG|CODE|DART|DDES|EDST|FADA|HUMS|IDES|INST|INTA|LAND|LING|MDIA|MUSC|PLAN|PPEC|SDES|SOCW|SOSS|SUSD|UDES)/,
  },
  {
    name: "law and justice",
    programs: /^(3422|4505|470)/,
    courses: /^(CRIM|LAWJ|LAWS)/,
  },
  {
    name: "engineering",
    programs: /^(3061|3635|3706|3707|3736|3768|377|4515|8660)/,
    courses:
      /^(AERO|ATOM|BINF|BIOM|CEIC|CHEN|COMP|CVEN|DESN|ELEC|ENGG|FOOD|GMAT|GSOE|MANF|MECH|MERE|MINE|MMAN|MTRN|PHTN|PTRL|SENG|SOLA|TELE)/,
  },
  {
    name: "medicine and health",
    programs: /^(318|3805|3831|389)/,
    courses:
      /^(ANAT|BIOP|DIET|EXPT|HDAT|HESC|HLTH|MDCN|MFAC|NEUR|OPTM|PATH|PHAR|PHCM|PHRM|PHSL|PSCY|SOMS|SWCH|VISN)/,
  },
];
const SCIENCE = {
  name: "science",
  courses:
    /^(ANAT|AVIA|BABS|BEES|BINF|BIOC|BIOP|BIOS|BIOT|CHEM|CLIM|COMP|DATA|FOOD|GEOS|MATH|MATS|MICR|MSCI|NEUR|OPTM|PATH|PHAR|PHSL|PHYS|PSYC|SCIF|SOMS|VISN)/,
};

const facultyOf = (program) => FACULTIES.find(({ programs }) => programs.test(program)) ?? SCIENCE;

export const nameFaculty = (program) => facultyOf(program).name;
export const isInFaculty = (program, code) => facultyOf(program).courses.test(code);
