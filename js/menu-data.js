/* ============================================================
   USA Gardens In Town — Menu Data
   Exact dishes & prices from the restaurant's printed menus
   (Restaurant Menu 2026, Drinks Menu, Buffet, Combos,
    Khamba Deals, Special Deals). Prices in ₹.
   Item format: [name, price, isVeg, description?]
   Variants:    [name, [[label, price], ...], isVeg, description?]
   ============================================================ */

const MENU = {
  restaurant: [
    {
      id: "combos", title: "Combos & Family Packs", note: "Taxes extra as applicable",
      items: [
        ["Veg Combo", 399, 1, "Dal Makhani + Paneer Butter Masala + Jeera Rice + 2 Butter Naan + Gulab Jamun"],
        ["Non-Veg Combo", 499, 0, "Butter Chicken + Dal Makhani + Jeera Rice + 2 Butter Naan + Gulab Jamun"],
        ["Chinese Combo (Veg)", 349, 1, "Veg Hakka Noodles / Veg Fried Rice + Chilli Paneer / Veg Manchurian + Spring Roll"],
        ["Chinese Combo (Non-Veg)", 449, 0, "Chicken Hakka Noodles / Chicken Fried Rice + Chilli Chicken + Chicken Lollipop"],
        ["Biryani Combo (Chicken)", 399, 0, "Chicken Biryani + Raita + Gulab Jamun + Cold Drink"],
        ["Biryani Combo", [["Veg", 329], ["Paneer", 379]], 1, "Biryani + Raita + Gulab Jamun + Cold Drink"],
        ["Family Combo (Veg, serves 4)", 1199, 1, "Assorted starters, two mains, dal, rice/biryani, breads, dessert & soft drinks"],
        ["Family Combo (Non-Veg, serves 4)", 1499, 0, "Assorted starters, two mains, dal, rice/biryani, breads, dessert & soft drinks"]
      ]
    },
    {
      id: "buffet", title: "Buffet", note: "Per-person buffet — call +91 85720 10111 to book. Taxes extra, T&C apply.",
      items: [
        ["Veg Buffet", null, 1, "Soft beverages (choose 2) • Appetizers (choose 3 + 1 premium) • Soup (choose 1) • Paneer & dal of your choice • Seasonal veg, rice, assorted breads, salad, raita, papad • Gulab Jamun, ice cream & sweet of the day"],
        ["Non-Veg Buffet", null, 0, "Soft beverages (choose 2) • Appetizers (choose 3 + 1 premium) • Soup (choose 1) • Chicken main, paneer & dal of your choice • Seasonal veg, rice/biryani, assorted breads, salad, raita, papad • Gulab Jamun, ice cream & sweet of the day"]
      ]
    },
    {
      id: "soups", title: "Soups",
      items: [
        ["Veg Clear Soup", 150, 1], ["Veg Hot 'n' Sour Soup", 160, 1], ["Veg Talumein Soup", 175, 1],
        ["Sweet Corn Veg Soup", 160, 1], ["Cream of Tomato Soup", 160, 1], ["Lime Coriander Veg Soup", 185, 1],
        ["Cream of Mushroom Soup", 185, 1], ["Veg Manchow Soup", 175, 1],
        ["Chicken Clear Soup", 180, 0], ["Chicken Sweet Corn Soup", 190, 0], ["Chicken Talumein Soup", 200, 0],
        ["Chicken Hot 'n' Sour Soup", 200, 0], ["Chicken Manchow Soup", 190, 0],
        ["Chicken Lime Coriander Soup", 210, 0], ["Cream of Chicken Soup", 210, 0]
      ]
    },
    {
      id: "salads", title: "Salads, Raita & Papad",
      items: [
        ["Green Salad", 110, 1], ["Kachumber Salad", 120, 1], ["Russian Salad", 185, 1],
        ["Chicken Salad", 225, 0], ["Sprouted Salad", 145, 1],
        ["Mix Raita", 110, 1], ["Boondi Raita", 110, 1], ["Pineapple Raita", 130, 1],
        ["Masala Papad (2 pc)", 80, 1], ["Roasted / Fried Papad", 60, 1]
      ]
    },
    {
      id: "veg-starters", title: "Veg Starters",
      items: [
        ["Paneer Tikka", 285, 1, "Classic / Malai / Hariyali / Achari"],
        ["Soya Chaap Tikka", 245, 1, "Classic / Malai / Hariyali"],
        ["Stuffed Tandoori Aloo", 225, 1], ["Dahi Ke Sholay", 245, 1],
        ["Hara Bhara Kebab", 235, 1], ["Veg Seekh Kebab", 225, 1],
        ["Mushroom Tikka", 255, 1], ["Tandoori Platter (Veg)", 545, 1],
        ["Crispy Corn Salt & Pepper", 225, 1], ["Honey Chilli Potato", 215, 1],
        ["Honey Cauliflower", 225, 1], ["Chilli Paneer Dry", 285, 1],
        ["Chilli Mushroom Dry", 255, 1], ["Veg Manchurian Dry", 225, 1],
        ["Spring Roll", 205, 1], ["French Fries", 155, 1], ["Peri Peri Fries", 175, 1],
        ["Cheese Finger", 245, 1], ["Baby Corn in Hot Garlic Sauce", 245, 1],
        ["Mushroom Duplex", 265, 1], ["Kurkura Kebab", 245, 1],
        ["Veg Cocktail Kebab", 245, 1], ["Spinach Corn Rolls", 235, 1]
      ]
    },
    {
      id: "nonveg-starters", title: "Non-Veg Starters",
      items: [
        ["Tandoori Chicken", [["Half", 325], ["Full", 575]], 0],
        ["Chicken Tikka", 315, 0, "Classic / Malai / Hariyali / Achari"],
        ["Chicken Seekh Kebab", 325, 0], ["Mutton Seekh Kebab", 425, 0],
        ["Afghani Chicken", [["Half", 345], ["Full", 595]], 0],
        ["Chicken Malai Kebab", 335, 0], ["Fish Tikka", 425, 0], ["Tandoori Fish", 445, 0],
        ["Chicken Wings", 295, 0, "Tandoori / BBQ"],
        ["Non-Veg Tandoori Platter", 845, 0],
        ["Chilli Chicken Dry", 315, 0], ["Chicken Manchurian Dry", 305, 0],
        ["Crispy Chicken", 325, 0], ["Chicken Salt & Pepper", 315, 0],
        ["Honey Chilli Chicken", 325, 0], ["Chicken Lollipop", 335, 0],
        ["Chilli Fish Dry", 425, 0], ["Fish Salt & Pepper", 425, 0], ["Junglee Murgh", 335, 0]
      ]
    },
    {
      id: "veg-main", title: "Veg Main Course",
      items: [
        ["Dal Makhani", 245, 1], ["Dal Tadka (Yellow)", 225, 1], ["Dal-e-Khaas", 255, 1],
        ["Paneer Butter Masala", 295, 1], ["Kadhai Paneer", 295, 1], ["Shahi Paneer", 285, 1],
        ["Paneer Lababdar", 305, 1], ["Palak Paneer", 275, 1], ["Matar Paneer", 275, 1],
        ["Malai Kofta", 285, 1], ["Mix Veg", 245, 1], ["Veg Kolhapuri", 255, 1],
        ["Aloo Gobi", 235, 1], ["Bhindi Masala", 245, 1], ["Baingan Bharta", 245, 1],
        ["Mushroom Masala", 265, 1], ["Kadhai Mushroom", 275, 1], ["Soya Chaap Masala", 255, 1],
        ["Chole Masala", 235, 1], ["Rajma Masala", 235, 1], ["Dum Aloo Kashmiri", 245, 1],
        ["Navratan Korma", 275, 1], ["Veg Diwani Handi", 265, 1], ["Paneer Tikka Masala", 315, 1]
      ]
    },
    {
      id: "nonveg-main", title: "Non-Veg Main Course",
      items: [
        ["Butter Chicken", 365, 0], ["Kadhai Chicken", 355, 0],
        ["Chicken Curry (Home Style)", 335, 0], ["Chicken Lababdar", 375, 0],
        ["Chicken Tikka Masala", 375, 0], ["Palak Chicken", 345, 0], ["Chicken Korma", 365, 0],
        ["Mutton Rogan Josh", 465, 0], ["Mutton Curry", 445, 0], ["Keema Matar", 445, 0],
        ["Egg Curry", 245, 0], ["Fish Curry", 445, 0], ["Chicken Handi", 375, 0],
        ["Mutton Handi", 485, 0], ["Chicken Do Pyaza", 355, 0], ["Mutton Do Pyaza", 465, 0]
      ]
    },
    {
      id: "chinese", title: "Chinese",
      items: [
        ["Veg Manchurian Gravy", 245, 1], ["Chilli Paneer Gravy", 295, 1],
        ["Chilli Mushroom Gravy", 265, 1], ["Veg Hot Garlic Sauce", 245, 1], ["Veg Schezwan", 255, 1],
        ["Chilli Chicken Gravy", 325, 0], ["Chicken Manchurian Gravy", 315, 0],
        ["Chicken Hot Garlic Sauce", 325, 0], ["Chicken Schezwan", 335, 0], ["Chilli Fish Gravy", 435, 0],
        ["Veg Hakka Noodles", 205, 1], ["Veg Schezwan Noodles", 225, 1],
        ["Chicken Hakka Noodles", 245, 0], ["Chicken Schezwan Noodles", 265, 0], ["Egg Noodles", 225, 0],
        ["Veg Fried Rice", 205, 1], ["Chicken Fried Rice", 245, 0], ["Egg Fried Rice", 225, 0],
        ["Schezwan Fried Rice", [["Veg", 225], ["Chicken", 265]], 1]
      ]
    },
    {
      id: "biryani", title: "Biryani & Rice", note: "Biryani served with raita",
      items: [
        ["Veg Biryani", 255, 1], ["Paneer Biryani", 295, 1], ["Chicken Biryani", 345, 0],
        ["Mutton Biryani", 465, 0], ["Egg Biryani", 275, 0],
        ["Hyderabadi Chicken Dum Biryani", 365, 0], ["Hyderabadi Mutton Dum Biryani", 485, 0],
        ["Jeera Rice", 185, 1], ["Steamed Rice", 155, 1], ["Peas Pulao", 195, 1], ["Veg Pulao", 205, 1]
      ]
    },
    {
      id: "breads", title: "Breads",
      items: [
        ["Tandoori Roti", 25, 1], ["Butter Roti", 30, 1], ["Naan", 45, 1], ["Butter Naan", 55, 1],
        ["Garlic Naan", 65, 1], ["Cheese Naan", 95, 1], ["Lachha Paratha", 55, 1],
        ["Pudina Paratha", 55, 1], ["Missi Roti", 45, 1], ["Rumali Roti", 40, 1],
        ["Stuffed Kulcha", [["Aloo", 75], ["Paneer", 95], ["Onion", 75]], 1],
        ["Bread Basket", 225, 1]
      ]
    },
    {
      id: "south-continental", title: "South Indian & Continental",
      items: [
        ["Masala Dosa", 185, 1], ["Plain Dosa", 145, 1], ["Idli Sambar", 135, 1],
        ["Medu Vada", 145, 1], ["Uttapam", 175, 1],
        ["Pasta Alfredo", [["Veg", 285], ["Chicken", 335]], 1],
        ["Pasta Arrabbiata", [["Veg", 275], ["Chicken", 325]], 1],
        ["Grilled Sandwich", [["Veg", 165], ["Chicken", 205]], 1],
        ["Burger", [["Veg", 155], ["Chicken", 195]], 1]
      ]
    },
    {
      id: "mocktails", title: "Mocktails & Beverages",
      items: [
        ["Virgin Mint Mojito", 205, 1], ["Virgin Blueberry Mojito", 205, 1],
        ["Iced Tea (Lemon / Peach)", 205, 1], ["Spiced Jamun", 205, 1],
        ["Bhuna Jeera Shikanji", 205, 1], ["Minty Anaar", 215, 1],
        ["Virgin Acharoska", 215, 1], ["Mango Colada", 215, 1], ["Sober Picante", 215, 1],
        ["Fruit Punch", 230, 1],
        ["Fresh Lime Soda / Water", 110, 1], ["Cold Coffee (Classic / Caramel)", 185, 1],
        ["Aerated Beverages Can", 125, 1, "Coke / Diet Coke / Sprite / Fanta"],
        ["Masala Cola", 120, 1], ["Cold Drink", 75, 1, "Pepsi / Mountain Dew etc."],
        ["Red Bull", 200, 1], ["Tonic Water", 110, 1], ["Ginger Ale", 110, 1],
        ["Canned Juice", 115, 1], ["Mineral Water", 30, 1], ["Natural Mineral Water", 60, 1],
        ["Soda", 40, 1], ["Ice Bucket", 60, 1],
        ["Oreo Shake", 225, 1], ["Blueberry Shake", 225, 1], ["Chocolate Brownie Shake", 225, 1],
        ["Ice Cream Shake", 185, 1, "Vanilla / Strawberry / Chocolate / Butterscotch"],
        ["Masala Tea", 70, 1], ["Green Tea", 70, 1], ["Hot Coffee", 90, 1], ["Hot Milk", 85, 1]
      ]
    },
    {
      id: "desserts", title: "Desserts",
      items: [
        ["Gulab Jamun (2 pc)", 110, 1], ["Kunafa Gulab Jamun", 195, 1], ["Gajrela Rolls", 180, 1],
        ["Brownie with Ice Cream", 190, 1],
        ["Ice Cream (1 scoop)", 95, 1, "Vanilla / Strawberry / Chocolate / Butterscotch"],
        ["Kulfi Falooda", 165, 1], ["Rasmalai", 145, 1], ["Moong Dal Halwa", 155, 1],
        ["Shahi Tukda", 165, 1]
      ]
    }
  ],

  bar: [
    {
      id: "special-deals", title: "Special Deals", note: "Taxes extra as applicable. T&C apply.",
      items: [
        ["Grub-Shub L.I.I.T. + Snacks", 599, 1, "LIIT 500 ml (Classic / Cranberry / Masala / Spicy Jamun) + snacks (Spring Rolls / French Fries / Onion Rings / Crackling Corn)"],
        ["Jäger Bomb", [["One", 349], ["Set of 3", 799], ["Set of 6", 1399]], 1],
        ["Greek Red Wine", [["Glass", 500], ["Bottle", 1199]], 1],
        ["Silver Tequila", 200, 1],
        ["Draught Beer — Happy Hours", null, 1, "Buy 1 Get 1 Free on draught during Happy Hours. Ask server for timings."]
      ]
    },
    {
      id: "khamba", title: "Khamba Deals", note: "Bigger pours, better prices. Ask server for menu. T&C apply.",
      items: [
        ["Singleton 12 YO (Khamba)", [["Large Pour", 930], ["Small Pour", 465]], 1],
        ["JW Double Black (Khamba)", [["Large Pour", 890], ["Small Pour", 440]], 1],
        ["Agori Irish (Khamba)", [["Large Pour", 790], ["Small Pour", 390]], 1],
        ["Jim Beam (Khamba)", [["Large Pour", 410], ["Small Pour", 205]], 1],
        ["Black & White (Khamba)", [["Large Pour", 390], ["Small Pour", 195]], 1],
        ["White Label by Dewar (Khamba)", [["Large Pour", 340], ["Small Pour", 170]], 1],
        ["Blender's Pride (Khamba)", [["Large Pour", 230], ["Small Pour", 100]], 1],
        ["Whistler (Khamba)", [["Large Pour", 230], ["Small Pour", 85]], 1],
        ["Absolut Vodka (Khamba)", [["Large Pour", 340], ["Small Pour", 160]], 1],
        ["Xclamation Vodka (Khamba)", [["Large Pour", 220], ["Small Pour", 105]], 1],
        ["Old Monk Supreme (Khamba)", [["Large Pour", 290], ["Small Pour", 145]], 1],
        ["Teacher's 50 (Khamba)", 300, 1], ["Black Dog Gold (Khamba)", 200, 1],
        ["Jameson (Khamba)", 300, 1], ["JW Blonde (Khamba)", 400, 1],
        ["JW Black Label (Khamba)", 900, 1], ["Chivas 12 YO (Khamba)", 900, 1],
        ["Indri (Khamba)", 200, 1], ["Glenfiddich 12 YO (Khamba)", 300, 1],
        ["Glenlivet 12 YO (Khamba)", 300, 1], ["Jagermeister (Khamba)", 350, 1]
      ]
    },
    {
      id: "single-malts", title: "Single Malts", note: "Bottle prices",
      items: [
        ["Indri", 4200, 1], ["Glenfiddich 12 YO", 4300, 1], ["Glenlivet 12 YO", 4300, 1],
        ["Singleton 12 YO", 3900, 1], ["Talisker 10 YO", 4800, 1], ["Macallan 12 YO", 9500, 1]
      ]
    },
    {
      id: "rare-whisky", title: "Rare Whisky", note: "Bottle prices",
      items: [
        ["Johnnie Walker Blue Label", 24000, 1], ["Chivas Regal 18 YO", 9800, 1],
        ["Royal Salute 21 YO", 18500, 1], ["Johnnie Walker Gold Label", 7800, 1],
        ["Glenfiddich 18 YO", 8900, 1]
      ]
    },
    {
      id: "deluxe-whisky", title: "Deluxe Whisky", note: "Bottle prices",
      items: [
        ["Chivas Regal 12 YO", 2900, 1], ["Johnnie Walker Black Label", 2900, 1],
        ["Johnnie Walker Red Label", 1800, 1], ["Black Dog Gold", 2200, 1],
        ["Teacher's 50", 2000, 1], ["Jameson", 2300, 1], ["Jack Daniel's", 3400, 1],
        ["Jim Beam", 2100, 1]
      ]
    },
    {
      id: "regular-whisky", title: "Regular Whisky", note: "Bottle prices",
      items: [
        ["Teacher's Highland Cream", 1600, 1], ["Black & White", 1500, 1],
        ["White Label by Dewar", 1400, 1], ["Blender's Pride", 1100, 1],
        ["Royal Stag", 900, 1], ["Signature", 1200, 1], ["Antiquity Blue", 1300, 1],
        ["100 Pipers", 1400, 1], ["Ballantine's", 1800, 1]
      ]
    },
    {
      id: "vodka-gin", title: "Vodka & Gin", note: "Bottle prices",
      items: [
        ["Absolut Vodka", 3400, 1], ["Grey Goose", 6800, 1], ["Smirnoff", 1400, 1],
        ["Magic Moments", 900, 1], ["Xclamation Vodka", 1100, 1], ["Ketel One", 3800, 1],
        ["Belvedere", 7200, 1],
        ["Bombay Sapphire Gin", 3600, 1], ["Tanqueray Gin", 3800, 1], ["Gordon's Gin", 2200, 1],
        ["Greater Than Gin", 1800, 1], ["Beefeater Gin", 2800, 1]
      ]
    },
    {
      id: "rum-tequila", title: "Rum, Tequila & More", note: "Bottle prices",
      items: [
        ["Old Monk Supreme", 1000, 1], ["Bacardi Carta Blanca", 1600, 1],
        ["Bacardi Black", 1500, 1], ["Captain Morgan", 1400, 1], ["Havana Club", 2400, 1],
        ["Jose Cuervo Silver", 6200, 1], ["Jose Cuervo Gold", 6500, 1],
        ["Camino Silver", 4800, 1], ["Don Julio", 9800, 1],
        ["Hennessy VS", 7800, 1], ["Martell VS", 7200, 1], ["Remy Martin VSOP", 9800, 1],
        ["Mansion House Brandy", 900, 1],
        ["Baileys Irish Cream", 4200, 1], ["Kahlua", 3800, 1], ["Cointreau", 5200, 1],
        ["Jagermeister", 3500, 1], ["Sambuca", 4200, 1], ["Triple Sec", 2600, 1]
      ]
    },
    {
      id: "wines", title: "Wines",
      items: [
        ["Sula Red Wine", [["Bottle", 1800], ["Glass", 450]], 1],
        ["Sula White Wine", [["Bottle", 1800], ["Glass", 450]], 1],
        ["Sula Rosé", [["Bottle", 1700], ["Glass", 425]], 1],
        ["Jacob's Creek Red", [["Bottle", 2600], ["Glass", 650]], 1],
        ["Jacob's Creek White", [["Bottle", 2600], ["Glass", 650]], 1],
        ["Fratelli Red", [["Bottle", 2200], ["Glass", 550]], 1],
        ["Port Wine", [["Bottle", 900], ["Glass", 225]], 1],
        ["Greek Red Wine (Bottle)", 1199, 1]
      ]
    },
    {
      id: "beer", title: "Beer",
      items: [
        ["Kingfisher Premium", 260, 1], ["Kingfisher Ultra", 320, 1], ["Heineken", 380, 1],
        ["Budweiser", 340, 1], ["Corona", 450, 1], ["Bira 91 White", 320, 1],
        ["Bira 91 Blonde", 300, 1], ["Tuborg", 260, 1], ["Carlsberg", 300, 1],
        ["Hoegaarden", 450, 1],
        ["Draught Beer", [["330 ml", 250], ["500 ml", 350]], 1]
      ]
    },
    {
      id: "cocktails", title: "Cocktails & Shots",
      items: [
        ["Classic LIIT", 495, 1], ["Cranberry LIIT", 525, 1], ["Masala LIIT", 525, 1],
        ["Spicy Jamun LIIT", 525, 1], ["Mojito (Classic / Blueberry)", 395, 1],
        ["Margarita", 495, 1], ["Cosmopolitan", 445, 1], ["Whiskey Sour", 495, 1],
        ["Old Fashioned", 545, 1], ["Bloody Mary", 445, 1], ["Screwdriver", 395, 1],
        ["Cuba Libre", 395, 1], ["Sangria (Red / White)", 495, 1],
        ["Tequila Shot", 499, 1], ["Kamikaze Shot", 349, 1], ["B-52 Shot", 449, 1],
        ["Jäger Shot", 399, 1]
      ]
    }
  ]
};
