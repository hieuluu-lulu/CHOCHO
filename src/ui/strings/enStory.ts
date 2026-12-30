import type { UiStrings } from './vi';

/**
 * English copy of the story. Lines are found by the same keys as the Vietnamese ones and keep to
 * the same limit of 120 characters. The friends call the player "you", which fits anybody.
 */
export const enStory: UiStrings['story'] = {
  speakers: {
    ti: 'Tí',
    na: 'Na',
    'bac-tu': 'Uncle Tư',
    'co-hanh': 'Aunt Hạnh',
    'chu-bay': 'Uncle Bảy',
    'ba-sau': 'Grandma Sáu',
    'ong-lai': 'Grandpa Lái',
    mother: 'Mom',
    father: 'Dad',
  },
  lines: {
    'intro-1':
      'There you are, {name}! School is out! I wrote a whole list: “What Is Fun in Our Hamlet?”',
    'intro-2':
      'Find the banyan, ring a bicycle bell, watch the dog with the loudest bark… All fun, and no bother to anybody.',
    'intro-3':
      'Whoever is done before the loudspeaker calls dinner time wins! We meet at Uncle Tư’s shop.',
    'intro-4': 'Wait… what a wind! Tí, hold on to the paper!',
    'intro-5': 'Oh no! It’s gone! One page flew over towards Vàng’s gate!',
    'intro-6':
      'Could you fetch it? Go gently: if Vàng is startled and barks, just run for the village gate.',
    'ti-waiting-1': 'The page came down right in front of Vàng’s gate, across the lane. See it?',
    'na-waiting-1':
      'The page is in front of Vàng’s gate. If Vàng barks once you have it, run straight for the village gate.',
    'page-back-1': 'You got it, {name}! The list has all its pages again.',
    'page-back-2':
      'Vàng barked that loud and you still brought it back? I’ll say it chased you three times round the hamlet!',
    'page-back-3':
      'Vàng was only startled. We go on tomorrow: they say this lane leads through to that one…',
    'ti-chatter-1': 'When Vàng barked I jumped as high as the shop’s roof. Honest!',
    'na-chatter-1':
      'Every dog has a place of its own. Watching from a little way off is fun enough.',
    'bac-tu-hello-1':
      'Well, {name}, aren’t you quick on your feet! I’m Uncle Tư. My shop has everything.',
    'bac-tu-hello-2':
      'The communal house is right across the dike road. The market is east along it, the river west.',
    'bac-tu-hello-3':
      'The dogs here only bark to scare. Leave them in peace and they will like you. Have fun!',
    'bac-tu-again-1':
      'If you lose your way, go out to the dike road. And when the loudspeaker calls dinner, off home with you.',
    'shortcuts-1':
      'I know two great shortcuts! One is behind the well yard, one beside the big tiled house.',
    'shortcuts-2':
      'I drew a chalk arrow half way along each. Walk past both and you will know the way.',
    'shortcuts-3':
      'And look out for Mực’s paw prints! It keeps carrying things off to hide them somewhere.',
    'ti-shortcuts-1': 'Mực’s tracks start at the banyan. I swear they are as big as a hat!',
    'na-shortcuts-1':
      'The first arrow is in the passage behind the well yard, the second right beside the big tiled house.',
    'na-run-1':
      'Now that you know the way, run it in one go! Start at the pennants here by the crossroads.',
    'na-ran-1': 'You know the lanes like one of us now! Tí is thinking up a dare for you.',
    'dare-1':
      'You know all the shortcuts, {name}? Then I dare you: keep up with Bông by the river!',
    'dare-2':
      'Bông loves to run. It goes ahead, you follow the golden paw prints. Just don’t block its way.',
    'dare-3':
      'West along the dike road and you are at the football field. Come back and tell me everything!',
    'ti-race-1':
      'Bông is by the fishing hut at the river. Walk up to it and it runs ahead to show the way.',
    'na-race-1':
      'Don’t drive Bông into a corner. Just run behind, and it will wait for you by itself.',
    'race-done-1': 'All round the field? So did Bông chase you, or did you chase Bông?',
    'race-done-2': 'Nobody chased anybody. They just ran together!',
    'race-done-3': 'Then I’ll say you outran a bicycle. Oh, and Uncle Tư is looking for a helper.',
    'ti-parcel-1': 'Uncle Tư has been calling for you. It must be something good!',
    'na-parcel-1':
      'The communal house? Just outside the village. From the gate, look a little to the right.',
    'parcel-1':
      'There you are, {name}! Would you take this tea to Aunt Hạnh at the communal house?',
    'parcel-2':
      'Out of the gate, across the dike road, a little to the right. Take it slowly, don’t drop it.',
    'ti-yard-1': 'It gets windy in that yard. Tell me all about it when you have helped Aunt Hạnh!',
    'bac-tu-parcel-1':
      'Aunt Hạnh is at the communal house: out of the gate, across the road, a little to the right.',
    'bac-tu-thanks-1':
      'Aunt Hạnh can’t stop praising you. If anything fun happens, come and tell me too.',
    'hanh-hello-1':
      'Hello, dear. The yard belongs to everybody: play as you like, but keep it peaceful.',
    'delivery-1': 'The tea from Uncle Tư? Thank you, dear. Put it on the bench for me.',
    'delivery-2':
      'Oh my! What a gust! The hats are gone, and the children’s ball is rolling off along the road!',
    'delivery-3':
      'Would you pick up the three hats? For the ball, turn left at the gate and look by the road.',
    'hanh-tidy-1':
      'Three hats in the yard; and the ball lies by the road, to the left of the gate.',
    'calm-1': 'All the hats, and the ball too. The yard looks as if nothing had ever happened!',
    'calm-2': 'You know how to lend a hand, {name}. If it gets loud next time, I will look away.',
    'hanh-calm-1':
      'Ú at the market barks loudly, but it is really shy. Stand still, and it gets used to you.',
    'missing-1':
      'Oh no, {name}! The last page of the list is gone. And the loudspeaker will call any minute!',
    'missing-2': 'I… I know I put it somewhere. Maybe I left it with somebody?',
    'missing-3': 'Could you ask Uncle Tư, Uncle Bảy who mends bicycles, and Aunt Hạnh for us?',
    'ti-missing-1': 'My backpack? I looked there already… I think. Nothing but sweet wrappers.',
    'na-missing-1':
      'Uncle Tư at the counter, Uncle Bảy at the end of the market, Aunt Hạnh at the communal house.',
    'clue-shop-1':
      'A page? Tí had it in one hand while buying sweets, then dashed off towards the market.',
    'bac-tu-clue-1': 'Ask Uncle Bảy and Aunt Hạnh as well. The whole hamlet keeps an eye on Tí.',
    'clue-repair-1':
      'Tí came by to pump up a tyre. Sweets in hand, page under one arm, and off to the communal house.',
    'clue-yard-1':
      'I saw Tí fold the page so it would not blow away, and stuff it somewhere behind, on the back.',
    'bac-tu-backpack-1': 'On Tí’s back? Then go and ask Tí, right there at the crossroads.',
    'backpack-1': 'On the back? Tí, did you look in your backpack again?',
    'backpack-2': 'I told you, I looked already! There is no way it could be in—',
    'fallen-1':
      'Ú barks way over in the market and Tí jumps sky-high! Look, the page fell out of the backpack!',
    'reunion-1': 'So it was in my backpack all along! Let’s not tell anybody about this one.',
    'reunion-2':
      'Too late, I already did! Three times round the hamlet, jumping as high as the roof…',
    'reunion-3':
      'Every page and every game! Take it to Uncle Tư’s counter, so the whole hamlet can see it!',
    'pin-it-1': 'Take the list to Uncle Tư’s counter. Quick, before the loudspeaker calls dinner!',
    'ending-1':
      '“What Is Fun in Our Hamlet?” Very good! I’ll pin it by the counter for all to see.',
    'ending-2':
      'You had the whole hamlet laughing all afternoon. Here, {name}, a postcard to keep.',
    'ending-3':
      'The loudspeaker is calling dinner! Home, or my mother will come all the way out here!',
    'ending-4': 'More tomorrow, {name}. But remember… don’t bother our dog friends!',
    'bac-tu-after-1':
      'The list still hangs right here. Everybody who comes in reads it and laughs.',
    'ti-after-1': 'Tomorrow we write a new list! First page: who can get up the earliest.',
    'na-after-1':
      'The dogs have all gone home to sleep. Let’s wander about, there is so much left to see.',
    'bay-hello-1':
      'Uncle Bảy mends bicycles! Squeaky wheels, a bell that won’t ring: bring them all to me.',
    'bay-hello-2':
      'I just fitted a new bell. Ride it along the dike road and ring it at every mark, will you?',
    'bay-thanks-1':
      'What a clear ring! I could hear every bit of it from the far end of the market.',
    'snack-1':
      'Fried cakes, dear? Oh, and could you take this bag to Grandpa Lái at the ferry landing?',
    'snack-2':
      'He has waited for passengers since morning and must be starving. West, to the end of the dike road.',
    'sau-waiting-1':
      'They are still hot. Take them to Grandpa Lái at the landing before they get cold.',
    'sau-thanks-1': 'Grandpa Lái liked my cakes? Then I will fry some more tomorrow!',
    'lai-hello-1':
      'The ferry won’t leave for a good while. Sit down and watch the water, it is cool here.',
    'lai-snack-1': 'Grandma Sáu’s fried cakes! Still hot, too. You really are quick, {name}.',
    'lai-snack-2':
      'Come by whenever you like. Sunset on the river is the prettiest thing in the hamlet.',
    'lai-after-1':
      'Bông likes to run round the football field over there. All it wants is somebody to run with.',

    'photo-1':
      'Hey, {name}! The wind lifted our list on the wall, and there is something tucked behind it.',
    'photo-2': 'A treasure map! I bet you three sweets that it’s a treasure map!',
    'photo-3':
      'Go and look beside Uncle Tư’s counter. Stand close to where we pinned the list, you’ll see.',
    'ti-photo-1': 'What do you call a treasure chest without the treasure? Just… a chest!',
    'na-photo-1': 'On the wall beside Uncle Tư’s counter. That’s where our list is pinned.',
    'photo-ask-1': 'Oh… where did you get this? I haven’t set eyes on it for years and years.',
    'photo-ask-2': 'Just four children. It’s torn, why look at it? Would you like a sweet?',
    'photo-ask-3':
      'If you want old stories, ask Granny Sáu and Uncle Bảy at the market. They never forget.',
    'bac-tu-photo-1': 'I’m very busy, some other day. Now who put these sweets in such a muddle…',
    'ti-corners-1':
      'Four corners, four hiding places. If there are more of you, split up. It’s so much quicker!',
    'na-corners-1': 'Uncle Tư is hiding something. The more he hides it, the more I want to know.',
    'tale-sau-1':
      'Good heavens, that’s the four of us! Me, Tư, Lái, and little Bảy with his missing teeth.',
    'tale-sau-2':
      'We had a list in those days as well: “What Is Fun in Our Hamlet?”. Exactly like yours!',
    'tale-sau-3':
      'We buried a box, to open when we were grown. And tore the photo in four, a corner each.',
    'tale-sau-4':
      'I hid my corner at the foot of the school drum. It must be there still, go and see!',
    'sau-corner-1': 'The school drum? From the market just follow the dike road on to the east.',
    'tale-bay-1':
      'The smallest, with no front teeth? That’s me! I was to guard the box, and fell asleep.',
    'tale-bay-2':
      'I hid my corner at the foot of the bamboo bridge, so that Mum wouldn’t wash it by mistake.',
    'tale-bay-3':
      'Ever since the key got lost, Tư and Lái haven’t said a single word to each other.',
    'bay-corner-1':
      'The bamboo bridge crosses the canal in the fields up north. Take the bicycle, it’s quicker.',
    'tale-lai-1': 'That box? Tư kept the key, and Tư lost it. And he won’t admit it, that’s all.',
    'tale-lai-2':
      'Forty years I’ve been waiting for a sorry. This river gets along faster than that.',
    'tale-lai-3':
      'Here’s my corner, take it. It’s not as if I looked at it every day… only sometimes.',
    'lai-tale-1': 'My ferry takes anybody across. Even a shopkeeper, if he would only ask.',
    'tale-tu-1': 'Old Lái says that I lost the key? He was the last one to hold it!',
    'tale-tu-2':
      'Forty years I’ve waited for him to come and buy his tea. He always sends somebody else.',
    'tale-tu-3':
      'Here’s mine, pressed in the account book. To keep it flat, that’s all. I’d quite forgotten it.',
    'bac-tu-tale-1': 'And old Lái, is he… keeping well? I’m only asking.',
    'ti-sides-1': 'Cross for forty years? The longest I was ever cross with Na was one afternoon.',
    'na-sides-1': 'Old Lái tells it one way, Uncle Tư another. Let’s hear both of them out first.',
    'mend-1': 'All four corners! Wait… turn it over. There’s a drawing on the back!',
    'mend-2': 'A MAP! I told you so! You owe me three sweets!',
    'mend-3':
      'Three marks: a pagoda roof, an egret and a lighthouse. A word is carved at each of them.',
    'mend-4':
      'The pagoda is in the east, the egrets up north, the lighthouse out by the sea. Off we go!',
    'ti-map-1': 'What an egret! I took it for a chicken on stilts. Whoever drew that, back then?',
    'na-map-1':
      'Pagoda, egrets, lighthouse. With friends, each takes one: whatever one finds counts for all.',
    'ti-box-1':
      'Under the banyan in the fields! Out by the back of the hamlet, the tree that stands alone.',
    'na-box-1': 'Forty years under a tree. That box must be getting quite impatient by now.',
    'box-told-1':
      'That’s the very box! The brass lock is as good as new, I can’t bear to force it.',
    'box-told-2':
      'Wait… these dents are tooth marks! Tư had a dog then, Vện, that carried everything off.',
    'box-told-3':
      'Mực is Vện’s great-grandchild, you know. That family hides whatever it finds in one place.',
    'bay-box-1': 'The haystack in the kitchen garden. That whole family has always loved it.',
    'ti-key-1': 'Mực is related to Vện? No wonder my sandals never come home in pairs!',
    'na-key-1': 'So it was nobody’s fault. Just a dog that worked hard at picking things up.',
    'told-tu-1': 'The key! In Mực’s treasure? Then it was… my own Vện who carried it off?',
    'told-tu-2':
      'And I was cross with him for forty years. One question would have done, and I never asked.',
    'told-tu-3':
      '{name}, you go ahead to the ferry. Tell him that I… no, this one I have to say myself.',
    'bac-tu-key-1':
      'I’m practising my sorry in the mirror. It’s a lot harder than doing the accounts.',
    'told-lai-1': 'Vện? Ha ha! It sat right there while we quarrelled, and never said a word!',
    'told-lai-2': 'Forty years… Well then. Tonight we all meet at the landing, and open that box!',
    'told-lai-3':
      'Aunt Hạnh keeps the lanterns of the communal house. Ask her for one, and light our way.',
    'lai-key-1': 'No wind on the river tonight. Just right for setting lanterns afloat.',
    'lanterns-1':
      'You are opening it tonight? Here’s a lantern, I cleaned them all after the fair.',
    'lanterns-2':
      'There are four lamp posts along the dike. Light them as you pass, so that all find the way.',
    'lanterns-3': 'You go ahead. I’ll just lock the gate, and then I’m right behind you!',
    'hanh-night-1':
      'Four lamp posts along the dike road, from the village gate to the landing. Take your time.',
    'bac-tu-night-1':
      'Shh… I’m waiting for the lamps. And for old Lái to look this way, just the once.',
    'ti-night-1':
      'So dark, and I’m not scared a bit. Stand close to me… so that you aren’t scared!',
    'na-night-1': 'Once all four lamps are lit we can open the box. Look back towards the gate!',
    'sau-night-1': 'I fried two whole pans of cakes. Tonight everybody eats, and nobody quarrels.',
    'bay-night-1': 'I oiled the lock. Forty years, and it turns as smoothly as anything.',
    'lai-night-1':
      'Forty years at the oar and my hands never shook. And tonight, all at once, they do.',
    'mother-hello-1':
      'Up already, {name}? Dad has been in the fields since dawn. Go and play with Tí and Na.',
    'mother-hello-2':
      'Your clothes are in the wardrobe in your room. Put whatever you find on the shelf out here, by your door.',
    'mother-hello-3':
      'When it gets dark, your bed is made. Stay out longer if you like: our door is never locked.',
    'mother-day-1': 'Take your hat, the sun is strong. And lie down for a while if you get tired.',
    'mother-photo-1':
      'The photo on the notice board? Granny used to say that those children buried a box.',
    'mother-after-1':
      'What the grown-ups could not do in forty years, you did. I am so proud of you.',
    'mother-dark-1':
      'The lamp is lit, and we are both at home. Off to bed when you are sleepy; I’ll see to the net.',
    'mother-list-1':
      'Everybody loves your list! Get some sleep now. Tomorrow will have a story of its own.',
    'mother-festival-1':
      'I brought rice balls with sesame. All of us together: how lovely this is!',
    'father-hello-1':
      'Come to see me at work, {name}? I’m mending the bund, or the water runs into the next field.',
    'father-hello-2':
      'In the evening I walk home with the others, and we all eat together. Be back before dark!',
    'father-day-1':
      'Don’t stand in the sun for too long. It is nice and cool under the banyan over there.',
    'father-after-1':
      'When they buried that box I lay in my cradle. And you and your friends opened it. Well done!',
    'father-dark-1':
      'Ah, nothing like sitting down after a day in the fields. Now tell me: what did you play?',
    'father-festival-1':
      'Up on my shoulders, so that you can see! They drift all the way to the bend.',
    // Called to the door of their house, at noon or in the evening.
    'home-ti-1': 'Oh, {name}! We are just eating. Do you want some? There is crab soup!',
    'home-na-1': 'Mom has just called me in to eat. I’ll do the dishes, and then we play on!',
    'home-bac-tu-1': 'The shop is closed, and I’m listening to the radio. What is it, {name}?',
    'home-co-hanh-1':
      'I have only just come home from the yard. The rice is on. What is it, {name}?',
    'home-chu-bay-1': 'Three times with soap, and still oil on my hands. Do come in, {name}!',
    'home-ba-sau-1': 'I was counting the money, and now I have lost count! Never mind: once more.',
    'home-ong-lai-1':
      'The ferry is tied up, and the tea is on. Tomorrow I’ll take you across again.',
    // Woken up at night.
    'fair-ti-1':
      'Hey, {name}! It’s the fair tonight! Go and sit in one of the huts, it’s such fun!',
    'fair-na-1':
      'I did the dishes and ran all the way here. So many people! Have you made a lantern yet?',
    'abed-ti-1': '(yawns) Huh… {name}? I was just scoring against Bờm in my dream…',
    'abed-ti-2': 'It is so late. Let’s play tomorrow. Back to sleep… zzz…',
    'abed-na-1': 'Shh… not so loud, {name}. Everybody here is asleep.',
    'abed-na-2': 'I’ll be up early and wait at the crossroads. Good night!',
    'abed-bac-tu-1': 'Who is there? Ah, {name}. It is late, the shop is closed.',
    'abed-bac-tu-2': 'Sweets are for tomorrow. Off home with you, before your mother worries.',
    'abed-co-hanh-1': 'Oh, is that you, {name}? I had only just closed my eyes.',
    'abed-co-hanh-2': 'The night air is chilly. Go to bed, and come to the yard tomorrow.',
    'abed-chu-bay-1': 'Zzz… what? A flat tire, {name}?',
    'abed-chu-bay-2': 'No? Tomorrow, then. I was dreaming of my ninety-ninth inner tube.',
    'abed-ba-sau-1': 'Who buys fruit at this hour… Oh, is that you, {name}?',
    'abed-ba-sau-2': 'The market closed long ago. Go to bed, and I’ll keep you the best one.',
    'abed-ong-lai-1': 'The ferry is closed… Oh, {name}? I was just dozing off.',
    'abed-ong-lai-2':
      'All the boats rest at night. Come to the landing in the morning: first trip!',
    'abed-mother-1': 'Hm… are you back, {name}? I had just nodded off waiting for you.',
    'abed-mother-2': 'It is late. Off with your hat and into bed. Tomorrow is another day.',
    'abed-father-1': 'Zzz… hm? Is that you, {name}? Hungry, or was it a bad dream?',
    'abed-father-2': 'It’s all right, I’m here. Back to bed with you. Tomorrow will be a fine day.',
    'festival-1': 'All four lamps are lit. Listen, Tư… I’m sorry. For forty whole years.',
    'festival-2': 'So am I. Come over for tea tomorrow. And now together: one, two, three!',
    'festival-3':
      'A spinning top, marbles, and our old list! Oh dear, the ink has run all over it.',
    'festival-4':
      'I’ve never played any of these! Stand still among the egrets? Greet the lighthouse?',
    'festival-5': 'Then we play on tomorrow! Now for the lanterns. Everybody gets one wish.',
    'hanh-festival-1': 'Lights all along the river. It’s been years since I saw us all together.',
    'bac-tu-festival-1':
      'The photo is mended, it hangs beside your list now. The two look very much alike.',
    'ti-festival-1': 'I wished for… no, I won’t say. Na would only laugh.',
    'na-festival-1':
      'Look at the hidden missions in your journal. Every riddle there is a game from back then.',
    'sau-festival-1':
      'That old list is full of secret games. Some of them can only be played by two, mind you.',
    'bay-festival-1': 'I’m still the smallest in the photo. But I do have all my teeth now!',
    'lai-festival-1':
      'Next time you’re cross with somebody, ask them first. It can save you forty years.',
  },
  chapters: {
    prologue: {
      title: 'Prologue — School is out!',
      summary: 'Meet Tí and Na by the shop and get the list “What Is Fun in Our Hamlet?”.',
    },
    'chapter-1': {
      title: 'Chapter 1 — The whole hamlet wakes up',
      summary: 'Find the page the wind took, and get to know Uncle Tư.',
    },
    'chapter-2': {
      title: 'Chapter 2 — This lane leads to that one',
      summary: 'Na shows the shortcuts, and Mực leads to a hidden yard.',
    },
    'chapter-3': {
      title: 'Chapter 3 — Who is chasing whom?',
      summary: 'A race with Bông along a marked way.',
    },
    'chapter-4': {
      title: 'Chapter 4 — Uproar at the communal house',
      summary: 'Deliver things, give a ball back and help the yard settle down again.',
    },
    'chapter-5': {
      title: 'Chapter 5 — Before dinner time',
      summary:
        'Find the last page of the list and be back at the shop before the loudspeaker calls.',
    },
    epilogue: {
      title: 'End of Part 1 — A story for the corner shop',
      summary:
        'The list hangs by the counter, dinner is called, and the whole village stays open to you.',
    },
    'chapter-6': {
      title: 'Chapter 6 — The photo behind the list',
      summary: 'An old torn photo, four children, and a story that Uncle Tư would rather not tell.',
    },
    'chapter-7': {
      title: 'Chapter 7 — The two at the market',
      summary: 'Granny Sáu and Uncle Bảy remember a box, a list, and where two corners are hidden.',
    },
    'chapter-8': {
      title: 'Chapter 8 — Two sides of a river',
      summary: 'Old Lái tells it one way, Uncle Tư another. But there is only one photo.',
    },
    'chapter-9': {
      title: 'Chapter 9 — A map that children drew',
      summary: 'Three words, carved in three far corners, lead to a box buried forty years ago.',
    },
    'chapter-10': {
      title: 'Chapter 10 — A culprit on four paws',
      summary: 'A locked box, a lost key, and tooth marks that say it all.',
    },
    'epilogue-2': {
      title: 'End of Part 2 — A night by the river',
      summary: 'Light the lamps along the dike, open the old box and set lanterns afloat.',
    },
  },
  next: 'Next',
  done: 'Done',
  skip: 'Skip',
  nextKey: 'E',
  skipKey: 'Q',
  says: 'says:',
  title: 'Story',
};
