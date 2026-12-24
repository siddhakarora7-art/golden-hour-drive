// The people in the car: who they are, what they say, and how they talk with you.
import {SKINS,HAIRC,HAIRS,ACCS,TOPS,FURS} from './people.js';
export const VIBES={chill:'Chill',hype:'Hype',romantic:'Romantic',funny:'Funny',deep:'Deep thinker',caring:'Caring'};
export const ROLES=['Best friend','My love','Mum','Dad','Sibling','Grandparent','Childhood hero','Old friend','Someone I miss','Future me'];
export const VOICES={airy:'Airy',buttery:'Buttery',glassy:'Glassy',rounded:'Rounded'};
const pick=a=>a[Math.random()*a.length|0];
export const blank=(kind='person',i=0)=>({kind,name:kind==='dog'?'Biscuit':kind==='cat'?'Mochi':'',role:kind==='person'?'Best friend':'',vibe:'chill',about:'',voice:'airy',photo:null,skin:SKINS[(i*2+2)%SKINS.length],hair:HAIRS[(i*3+3)%(HAIRS.length-1)],hairColor:HAIRC[(i*2+1)%HAIRC.length],top:TOPS[(i*3+2)%TOPS.length],acc:'none',beard:false,fur:FURS[i%FURS.length]});
export const PRESETS=[
  {...blank('person',0),name:'Alex',role:'Best friend',vibe:'funny',hair:'curls',hairColor:HAIRC[1],skin:SKINS[3],top:TOPS[1],acc:'none'},
  {...blank('dog',0),name:'Biscuit'}];
// {n} is the passenger's nickname for you
const L={
  start:{any:['Seatbelts on. Let’s go!','Ready when you are.','This is already my favourite drive.'],hype:['LET’S GOOO!','Pedal down, music up!'],romantic:['Just us and the road. Perfect.','Anywhere, as long as it’s with you.'],funny:['I packed snacks. I also ate the snacks.','I call permanent shotgun.'],deep:['Every road is a small promise.','Funny how leaving can feel like arriving.'],caring:['Did you sleep well? Okay, let’s have a good one.','Take it easy, we have all evening.']},
  drift:{any:['Whoa, sideways!','Smooth!','That slide was gorgeous.'],hype:['SIDEWAYS! YES!','Do that again! DO THAT AGAIN!'],funny:['My coffee is now a shirt.','I think I left my stomach at that corner.'],romantic:['Showing off for me? It’s working.'],deep:['Grip is overrated.'],caring:['Okay! Both hands on the wheel, please.']},
  air:{any:['We’re flying!','Wheels up!','That was so much air!'],hype:['AIRBORNE!','NEW RECORD!'],funny:['This is your captain speaking.','Is the landing gear down?'],caring:['Next time, warn me!']},
  crash:{any:['Ouch. We’re okay!','That’ll buff out.','Nobody saw that.'],hype:['Walk it off! GO GO GO!'],funny:['The tree started it.','I’ll add that to the list.'],romantic:['Still handsome driving. Mostly.'],caring:['Are you all right? No rush, start again.'],deep:['Everything solid has something to teach us.']},
  smash:{any:['Someone will be upset about that.','Bits everywhere!'],funny:['Farmer’s going to write a letter.','Free kindling!'],hype:['SMASH IT!']},
  near:{any:['That was close!','You could’ve touched it!'],hype:['Threaded the NEEDLE!'],funny:['I breathed in to make us thinner.'],caring:['Please leave them some space!']},
  fast:{any:['Look at us go!','The hedges are a blur!'],hype:['FASTER!','Keep it PINNED!'],funny:['My eyebrows have left the vehicle.'],romantic:['My heart’s racing. The car, too.'],deep:['At this speed, you can’t hold on to a single worry.'],caring:['A bit fast, but okay… I trust you.']},
  nitro:{any:['Hold on!','Whoa, NITRO!','My hat! Never mind, keep going!'],hype:['YES! HIT IT!','ALL OF IT! USE ALL OF IT!'],funny:['I have left my stomach at the last junction.','Is that button legal?'],romantic:['Take me to the horizon, then.'],deep:['Time feels thinner at this speed.'],caring:['Eek! Okay. Okay! I’m holding on.']},
  cruise:{any:['This is nice. No rush at all.','I could do this for hours.','Window down, arm out. Bliss.'],romantic:['Can we stay on this road forever?','I like how quiet it gets with you.'],funny:['If we go any slower, that sheep wins.'],deep:['Slow is a kind of luxury.'],caring:['You look relaxed. I’m glad.'],hype:['Okay, okay… cruising is good too.']},
  sunset:{any:['Look at that sky.','The whole sea’s gone gold.','That’s the one. That’s the sunset.','Everything’s glowing.'],romantic:['You look good in this light.','I’ll remember this one.','Same time tomorrow? And the day after?'],funny:['Whoever painted this is showing off.','Ten out of ten. Would sunset again.'],deep:['It’s the same sun, and never the same evening.','Endings can be the best part.'],hype:['LOOK. AT. THAT!'],caring:['Take a second. Really look at it.']},
  night:{any:['Look at all those stars.','Headlights and quiet roads. Love it.'],romantic:['Make a wish. I already did.'],deep:['Some of that light left before we were born.'],funny:['I’m not scared of the dark. You go first, though.']},
  rain:{any:['Listen to that rain.','Roads are slippy now, go gently.'],romantic:['Rain, music, you. I’m set.'],funny:['Convertible, you said. It’ll be fun, you said.'],deep:['Rain makes everything honest.']},
  spring:{any:['The cherry trees by the lake are out!','Smells like fresh grass.','Lambs weather!']},
  summer:{any:['Proper summer, this.','Lavender’s out by the windmill.','Ice cream at the next stop?']},
  autumn:{any:['Look at those oranges and reds!','The leaves chase the car, look.','Best season. No debate.']},
  winter:{any:['Snow! Real snow!','The lake’s frozen. Shall we drive on it?','My nose has gone numb. Worth it.']},
  mountain:{any:['Look at the size of those peaks!','My ears just popped.','You can see the whole valley from here.','There’s still snow up there!'],romantic:['Top of the world, with you.'],funny:['I’d wave at an eagle, but it seems busy.'],deep:['Mountains make our problems look the right size.'],hype:['SUMMIT! SUMMIT! SUMMIT!'],caring:['Mind the edge here, it’s a long way down.']},
  lake:{any:['Look, there’s the lake.','You can see the whole sky in the water.']},
  boat:{any:['We’re FLOATING. The car is floating!','Did the wheels just fold up?!','Ahoy! Somebody find a captain’s hat.','I did not know it could do that.'],hype:['CAR! BOAT! CARBOAT!','FULL SPEED AHEAD!'],funny:['Is this covered by the insurance?','Technically this is still a hatchback.'],romantic:['Sail us into that sunset.','Just us and the whole sea.'],deep:['Same road, really. It just moves now.'],caring:['Life jackets? Tell me there are life jackets.']},
  ashore:{any:['Land! Wheels are back.','And we’re a car again. Of course we are.','I’ve got sea legs now.'],funny:['Nobody on that beach will believe it.'],hype:['AGAIN! Do it again!']},
  isle:{any:['Our own island!','Let’s build a fire and stay.','You can see the whole mainland from here.'],funny:['I hereby name it after me.'],romantic:['Can we just live here?'],deep:['Funny how small the valley looks from out here.']},
  dolphin:{any:['Dolphins! Right there, look!','They’re racing us!'],hype:['DOLPHINS! GO GO GO!'],romantic:['Look at them. Just… look.'],funny:['They’re judging our paintwork.'],deep:['They look like they’ve got it all worked out.'],caring:['Careful, give them some room.']},
  bike:{any:['Okay. Holding on. Holding on tight.','Two wheels! I love this already.'],hype:['OPEN IT UP!'],funny:['If I scream, that’s a compliment.'],romantic:['Any excuse to hold on to you.'],deep:['No doors, no roof. Just the evening.'],caring:['I’ve got you. Lean and I’ll lean too.']},
  wheelie:{any:['Front wheel! The front wheel is UP!','I can see the sky. Why can I see the sky?'],hype:['WHEELIE! KEEP IT UP!'],funny:['Bikes have two wheels. Use both.'],romantic:['Show-off. Do it again.'],caring:['Gently down now. Gently.']},
  chase:{any:['West. Just keep going west.','That sun isn’t getting away from us.','Okay. Us against the sunset.'],hype:['CHASE THAT SUN!','WE ARE NOT LOSING TO A STAR!'],funny:['It’s only a hundred and fifty million kilometres. Easy.','Does the sun know it’s being followed?'],romantic:['I don’t want today to end either.','One more hour of this light, with you.'],deep:['Everyone watches it leave. We’re going after it.'],caring:['Quick, but careful. We’ll catch it.']},
  chase_sea:{any:['Straight at it! Aim for the lights!','Nothing between us and the sun now.'],hype:['OPEN WATER! FLOOR IT!'],funny:['The road ran out. We did not.'],romantic:['Look at that. A golden road, just for us.'],deep:['The light makes its own road out here.']},
  chase_home:{any:['It’s already dark at home. Look at us!','Everyone else has lost the sun by now.'],hype:['EXTRA SUNSET! BONUS SUNSET!'],funny:['Somebody at home is putting the bins out in the dark.'],romantic:['We’re borrowing time. I like it.'],deep:['So the day only ends if you stand still.'],caring:['I hope someone left a light on for us.']},
  chase_low:{any:['We’re losing it! Go, go!','It’s touching the water! Faster!'],hype:['NITRO! NOW! NOW!'],funny:['It’s doing the slow goodbye. Don’t let it!'],romantic:['Not yet. Please, not yet.'],deep:['Hold on to it. Just a little longer.'],caring:['You can do this. Foot down.']},
  chase_saved:{any:['It’s coming back up! It’s working!','Yes! Hold it there.'],hype:['WE’RE LIFTING THE SUN!'],funny:['Have you ever un-set a sun before?'],deep:['I’ve never seen a sunset change its mind.']},
  chase_late:{any:['Look at the time. And look at the sky!','It should be pitch black by now.'],hype:['THE SUN DOESN’T KNOW WHAT TIME IT IS!'],funny:['My body clock has resigned.'],romantic:['The longest evening of my life. Good.'],deep:['How long do you think we could keep this up?'],caring:['Are you tired? No? Then keep going.']},
  chase_win:{any:['We did it. We actually caught it.','Okay. Now you can go down.','Best seat in the world, and we earned it.'],hype:['WE CAUGHT THE SUN!'],funny:['Sun nil, us one.'],romantic:['You kept the sun up for me.','I’d chase it with you every night.'],deep:['We didn’t stop the day. We just stayed with it.'],caring:['I’m so proud of you. Look at it.']},
  chase_lose:{any:['There it goes. Still beautiful, though.','So close. Again?'],hype:['REMATCH! REMATCH!'],funny:['It had a head start. Billions of years of it.'],romantic:['We’ll catch it tomorrow. I’m not going anywhere.'],deep:['It had to go some time.'],caring:['You drove so well. One more go?']},
  sea:{any:['I can smell the sea.','Look, sails out on the water.','Salt air. That’s better.']},
  village:{any:['Slow down a bit, it’s pretty here.','I’d live in that one, with the thatch.'],funny:['Every window has someone judging our parking.']},
  castle:{any:['There’s the old castle!','Imagine living up there.']},
  festival:{any:['Can you hear that bass?','Look at the big wheel!','Let’s stop for one song.'],hype:['THIS IS MY SONG!']},
  vista:{any:['Let’s just sit here for a minute.','Turn the engine down. Listen.','This is why we came.'],romantic:['Come here. Let’s watch it go down.','Best seat in the world, this.'],funny:['Quick, act natural. It’s a scenic moment.'],deep:['Hold still. This is the bit we’ll remember.'],caring:['Breathe in. Good, isn’t it?'],hype:['OKAY THIS VIEW IS UNREAL!']},
  board:{any:['Got it!','Plus one thousand!'],funny:['That sign asked for it.']},
  trap:{any:['Did it flash? It definitely flashed.','What speed was that?!'],funny:['Smile for the camera!']},
  rewind:{any:['Did we just… go backwards?','Déjà vu.'],funny:['I felt that in my teeth.']},
  parked:{any:['No hurry. I like it here.','Shall we get going?','Listen, birds.']},
  chat:{any:['What’s the best trip you ever took?','What should we do when we get there?','Pick a song, any song.','If you could live anywhere on this road, where?','Remember to look up now and then.'],funny:['Would you rather drive a tiny car or a giant shoe?','I spy with my little eye… a hedge.'],deep:['What would you tell yourself, five years ago?','What are you ready to leave behind?'],romantic:['Tell me something you’ve never told me.','What did you think the first time we met?'],caring:['How are you, really?','Have you eaten today?'],hype:['Name your ultimate road-trip song. GO!']},
  reply:{any:['Ha, I love that.','Tell me more.','Mm. I was just thinking the same.','Good point, actually.','Honestly? Yes.'],funny:['Bold words from someone driving on the left.','I’ll allow it.'],deep:['Say that again, slower.','There’s something in that.'],romantic:['I could listen to you all night.','You always know what to say.'],caring:['I’m listening. Go on.','I’m proud of you, you know.'],hype:['YES! Exactly!','You’re speaking my language!']}};
const PET={dog:{any:['Woof!','(tail thumping on the seat)','(head out, ears flapping, delighted)','Wuff.'],fast:['Woof woof WOOF!','(ears fully horizontal)'],nitro:['AWOOOO!','(tongue now a flag)'],sunset:['(watches the sky, sighs happily)'],crash:['Yip!'],vista:['(sniffs the wind, very seriously)'],village:['(has seen a cat)'],lake:['(would like to swim, please)']},cat:{any:['Mrrp.','(unimpressed)','(kneads the seat)','Meow.'],fast:['Mrrrow?!'],sunset:['(slow blink)'],crash:['HSSS.'],vista:['(claims the whole valley)'],lake:['(looks at water, says no)']}};
export function line(p,ev){const b=p.kind==='person'?L[ev]:PET[p.kind];if(!b)return null;const l=p.kind==='person'?[...(b[p.vibe]||[]),...(b[p.vibe]||[]),...(b.any||[])]:(b[ev]||b.any);if(!l?.length)return null;p._last=p._last||[];const f=l.filter(x=>!p._last.includes(x)),t=pick(f.length?f:l);p._last.push(t);if(p._last.length>14)p._last.shift();return t}
/** Turns the car's situation into a prompt so a passenger can answer in character. */
export function prompt(p,all,you,ctx,hist,said){
  const others=all.filter(q=>q!==p).map(q=>q.kind==='person'?`${q.name} (${q.role.toLowerCase()})`:`${q.name} the ${q.kind}`).join(', ');
  return`You are voicing one passenger in a relaxing driving game. Stay in character and reply as spoken dialogue only.

Passenger: ${p.name}
Relationship to the driver: ${p.role||'friend'}
Personality: ${VIBES[p.vibe]}
What the driver told us about them: ${p.about||'nothing extra'}
Driver's name: ${you||'not given'}
Also along for the ride: ${others||'nobody else'}

Right now: ${ctx}

Recent conversation:
${hist.slice(-10).map(h=>`${h.who}: ${h.text}`).join('\n')||'(none yet)'}

The driver just said: "${said}"

Reply as ${p.name} in one or two short, natural sentences (under 35 words). React to what the driver said, and let the drive and scenery colour the reply when it fits. Be warm and specific. No stage directions, no quotation marks, no name prefix. Do not claim to remember real events that were not mentioned; invent nothing about the real person. Keep it suitable for all ages: if they are a partner, keep it sweet and light. If the driver seems to be in real distress, be kind, and gently suggest talking to someone they trust.`}
export {SKINS,HAIRC,HAIRS,ACCS,TOPS,FURS};
