/* Phase 1 content, copied as is from reference/encounter-space.html (PAGE, HUBS, ITEMS).
   Milestone 2 moves this to content/world.json behind the curated adapter, rewords the
   commerce-framed strand, and adds `links` for digging. */
import type { StartPage, Strand, Thing } from "./types";

export const PAGE: StartPage = {
  "title": "What Cambridgeport Used to Make",
  "by": "A short essay on a neighborhood's kitchens. Written for this prototype; what it touches is real, and sourced in the space around it.",
  "body": [
    "Walk down Massachusetts Avenue past Central Square and the brick blocks give little away. Labs and offices fill buildings that, for much of the last century, made sweets. From 1927 to 2003, a factory on Massachusetts Avenue turned out NECCO wafers, and a few streets toward the river a bakery had already given the country the Fig Newton.",
    "Most of the area's food history is a history of making things for other people: candy shipped across the country, a cookie named after a neighboring town, a marshmallow spread first stirred up in a Somerville kitchen and sold door to door before a Lynn company bought the formula.",
    "The area also taught people how to cook at home. Across the river, a cooking school's textbook made the level measuring cup a habit. On Irving Street, Julia Child's kitchen became so familiar from television that the Smithsonian took the whole room.",
    "None of this is hidden. It just isn't on the way to anywhere you were going."
  ]
};

export const STRANDS: Strand[] = [
  {
    "id": "home",
    "title": "Home kitchens",
    "body": "A Somerville stove, a cooking school's textbook, a kitchen on Irving Street."
  },
  {
    "id": "tv",
    "title": "Channel 2",
    "body": "Boston's public station, WGBH, put two Cambridge cooks on the air in the 1960s."
  },
  {
    "id": "measure",
    "title": "The written recipe",
    "body": "Level cups, chips in the dough, dumplings by another name."
  },
  {
    "id": "sugar",
    "title": "Sugar",
    "body": "Wafers, figs, fluff, cream pie, beans, and a flood."
  },
  {
    "id": "factories",
    "title": "Made for other people",
    "body": "Candy works, a biscuit bakery, a fish market."
  },
  {
    "id": "harbor",
    "title": "The harbor",
    "body": "Oysters, fish by the pound, and molasses off the ships."
  },
  {
    "id": "together",
    "title": "Eating together",
    "body": "Long tables, market stalls, a small café, food handed on."
  }
];

/* Where each strand's crossing sits. Hand-placed in the reference; milestone 2 replaces this with the seeded layout. */
export const CROSSING_AT: Record<string, [number, number]> = {
  "home": [
    1500,
    -800
  ],
  "tv": [
    2900,
    -350
  ],
  "measure": [
    1600,
    1000
  ],
  "sugar": [
    2300,
    -2300
  ],
  "factories": [
    4100,
    -2100
  ],
  "harbor": [
    4100,
    1000
  ],
  "together": [
    2800,
    2500
  ]
};

export const THINGS: Thing[] = [
  {
    "id": "necco",
    "src": "Massachusetts Avenue, 1927 to 2003",
    "title": "The wafer factory",
    "body": "The New England Confectionery Company made NECCO wafers in this Cambridge factory. Its water tower was painted as a roll of wafers.",
    "why": "the page you were reading mentions this",
    "strands": [
      "sugar",
      "factories"
    ],
    "link": "https://en.wikipedia.org/wiki/New_England_Confectionery_Company_Factory",
    "landmark": "the wafer factory"
  },
  {
    "id": "fig",
    "src": "Cambridgeport, 1891",
    "title": "Named after the next town over",
    "body": "The Kennedy Biscuit Company began mass-producing the Fig Newton here and named it for Newton, Massachusetts. The bakery is apartments now.",
    "why": "the page you were reading mentions this",
    "strands": [
      "sugar",
      "factories"
    ],
    "link": "https://en.wikipedia.org/wiki/F._A._Kennedy_Steam_Bakery"
  },
  {
    "id": "fluff",
    "src": "Somerville, around 1917",
    "title": "Marshmallow Fluff",
    "body": "Archibald Query made it in his kitchen and sold it door to door, then sold the formula to two candy makers from Lynn.",
    "why": "the page you were reading mentions this",
    "strands": [
      "sugar",
      "home",
      "factories"
    ],
    "link": "https://en.wikipedia.org/wiki/Archibald_Query"
  },
  {
    "id": "farmer",
    "src": "Boston Cooking-School Cook Book, 1896",
    "title": "The level cup",
    "body": "Fannie Farmer's cookbook helped make exact, level measurements the American habit.",
    "why": "the page you were reading mentions this",
    "strands": [
      "measure",
      "home"
    ],
    "link": "https://en.wikipedia.org/wiki/Fannie_Farmer"
  },
  {
    "id": "julia",
    "src": "103 Irving Street, 1961 to 2001",
    "title": "Julia Child's kitchen",
    "body": "When she moved to California, the whole room went to the Smithsonian's National Museum of American History.",
    "why": "the page you were reading mentions this",
    "strands": [
      "measure",
      "tv",
      "home"
    ],
    "link": "https://en.wikipedia.org/wiki/Julia_Child%27s_kitchen",
    "landmark": "Julia Child's kitchen"
  },
  {
    "id": "chen",
    "src": "Concord Avenue, 1958",
    "title": "Joyce Chen's restaurant",
    "body": "She called her pan-fried dumplings \"Peking ravioli\" so new customers would try them. Her TV show was taped at WGBH, on the French Chef set.",
    "strands": [
      "tv",
      "measure",
      "together"
    ],
    "link": "https://en.wikipedia.org/wiki/Joyce_Chen_(chef)"
  },
  {
    "id": "tollhouse",
    "src": "Toll House Inn, Whitman, around 1938",
    "title": "The first chocolate chip cookie",
    "body": "Ruth Wakefield, who ran the inn's kitchen, added chopped chocolate to a cookie dough.",
    "strands": [
      "sugar",
      "measure"
    ],
    "link": "https://en.wikipedia.org/wiki/Ruth_Graves_Wakefield"
  },
  {
    "id": "haymarket",
    "src": "Blackstone Street, Boston",
    "title": "Haymarket",
    "body": "Pushcarts and stalls near Faneuil Hall every Friday and Saturday. Its roots go back to about 1820.",
    "strands": [
      "together",
      "harbor"
    ],
    "link": "https://en.wikipedia.org/wiki/Haymarket_(Boston)",
    "landmark": "Haymarket"
  },
  {
    "id": "oyster",
    "src": "Union Street, 1826",
    "title": "Union Oyster House",
    "body": "Known as the oldest restaurant in the country to have stayed open continuously.",
    "strands": [
      "together",
      "harbor"
    ],
    "link": "https://en.wikipedia.org/wiki/Union_Oyster_House"
  },
  {
    "id": "parker",
    "src": "Parker House hotel, Boston",
    "title": "A pie from a hotel kitchen",
    "body": "Its chef is traditionally credited with the Boston cream pie, around 1856. The Parker House roll came later.",
    "strands": [
      "sugar",
      "together"
    ],
    "link": "https://en.wikipedia.org/wiki/Omni_Parker_House"
  },
  {
    "id": "durgin",
    "src": "Faneuil Hall Marketplace",
    "title": "Durgin-Park",
    "body": "Strangers shared long tables and the waitstaff were famously gruff. It closed in January 2019.",
    "strands": [
      "together"
    ],
    "link": "https://en.wikipedia.org/wiki/Durgin-Park"
  },
  {
    "id": "molasses",
    "src": "North End, 15 January 1919",
    "title": "The Great Molasses Flood",
    "body": "A storage tank burst and a wave of molasses swept through the neighborhood, killing 21 people.",
    "strands": [
      "sugar",
      "harbor"
    ],
    "link": "https://en.wikipedia.org/wiki/Great_Molasses_Flood"
  },
  {
    "id": "beans",
    "src": "Boston baked beans",
    "title": "Why it's called Beantown",
    "body": "Rum distilling made molasses plentiful here, and it became the usual sweetener in the city's baked beans.",
    "strands": [
      "sugar",
      "harbor",
      "home"
    ],
    "link": "https://en.wikipedia.org/wiki/Boston_baked_beans"
  },
  {
    "id": "pamplona",
    "src": "Bow Street, Harvard Square, 1959",
    "title": "Café Pamplona",
    "body": "Josefina Yanguas opened this small café, a place people came to sit and talk.",
    "strands": [
      "together"
    ],
    "link": "https://en.wikipedia.org/wiki/Caf%C3%A9_Pamplona"
  },
  {
    "id": "legal",
    "src": "Inman Square, 1950",
    "title": "A fish market first",
    "body": "Legal Sea Foods began as George Berkowitz's fish market. The first restaurant opened beside it in 1968.",
    "strands": [
      "harbor",
      "factories"
    ],
    "link": "https://en.wikipedia.org/wiki/Legal_Sea_Foods"
  },
  {
    "id": "toscanini",
    "src": "Main Street, Central Square, 1981",
    "title": "Toscanini's",
    "body": "An ice cream shop run by Gus and Mimi Rancatore, still scooping in Central Square.",
    "strands": [
      "sugar",
      "together"
    ],
    "link": "https://en.wikipedia.org/wiki/Toscanini%27s"
  },
  {
    "id": "freefood",
    "src": "Cambridge, 1981",
    "title": "Food For Free",
    "body": "A Cambridge group that rescues good food that would be thrown away and gets it to people who need it.",
    "strands": [
      "together"
    ],
    "link": "https://foodforfree.org/"
  }
];
