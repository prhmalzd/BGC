# Bechinim UX research · First pass

16 December 2026 · Mobile-first Persian PWA · Tehran pilot

**Decided** — بازی‌ها combines discovery and the shelf. پیدا کن opens on a list. میز بچین uses an editable sentence. The designs below are hypotheses to test within those decisions.

This desk review uses public product descriptions, help pages and a Persian event listing. No live app walkthrough, Mobbin screen review or player interviews were completed. The Shiraz example illustrates a possible venue policy, not its prevalence in Tehran.

## What the references change

| Published evidence | Proposed Bechinim response | What could go wrong |
| --- | --- | --- |
| [Meetup event search](https://help.meetup.com/hc/en-us/articles/39235072484109-Finding-an-event) supports nearby suggestions, keywords and date filtering. [Aftergame events](https://www.aftergame.co/conventions) supports seat and playing-time filters at conventions. | Put time, area and seats in the first scan of a result. Show the map switch beside filters. Offer “tonight” and “open seats” shortcuts. | Flexible plans without a date could disappear or look available tonight. Keep them separately labeled and outside strict date matches. |
| [Aftergame collections](https://www.aftergame.co/) connect game libraries with planning. | Open بازی‌ها on همه بازی‌ها for a new visitor. Keep قفسه من beside it. Reuse one game page with separate ownership and play-interest controls. | A collector might expect the shelf first. Test restoring their last section when they return. |
| [Partiful scheduling](https://help.partiful.com/en-us/articles/15525423-using-find-a-time-to-poll-guests-on-date-and-time) converts poll responses to RSVPs once a time is selected. | Bechinim can start with just a game. Ask interested players to confirm after a time and venue are known. | A player who never chose a time might otherwise occupy a scarce seat. |
| [Shiraz gathering on Flurto](https://flurto.com/events/games-shiraz-website-hamneshin/) describes a two-hour booking and a required café order or a separate payment. | Show mandatory spending alongside event and hourly fees. Exclude these gatherings from کاملاً رایگان. Ask Tehran venues which conditions apply. | A zero entry fee could be read as a zero-cost evening. |
| [W3C form labels](https://www.w3.org/WAI/tutorials/forms/labels/) describes how to associate labels and controls. | Give each editable phrase a visible cue and an accessible name containing its purpose and value. | A sentence can look like static copy, especially when values wrap on small screens. |

## First wireframes

**Approved for the MVP** — [original option 2](wireframes/discovery-2.png). Keep the game cover on the right, bilingual title, time, neighborhood, teaching and cost details, a compact chair icon with the open-seat count, and a left chevron for details. Keep search, filters and the map toggle above the list.

The [combined exploration](wireframes/discovery-combined.png) used too much horizontal space for seating diagrams. Leave them off discovery cards for the MVP.

### Find a seat

Sample card with fictional details

> روت · Root  
> پنجشنبه، ساعت ۱۸ · ونک · ۱ جای خالی  
> آموزش داریم · نیاز به تأیید میزدار  
> ورودی رایگان · سفارش از کافه الزامی

Open details for the full cost conditions and the host’s reservation report. Keep the public roster hidden. Show درخواستت فرستاده شد for pending approval and جات سر میزه for an allocated seat. If the plan is still forming, use علاقه دارم and explain that no seat is reserved yet.

### Create without inventing details

Keep Tehran visible as the editable city. Brackets indicate tappable controls in this sketch. Each line should still make sense if another value stays flexible.

> دلم می‌خواد [امشب] بازی کنم.  
> کجا؟ [با هم انتخاب کنیم]  
> چی بازی کنیم؟ [هر بازی‌ای]  
> چند نفر باشیم؟ [هنوز معلوم نیست]

Tap a value to edit it in place through a picker. Allow clearing it. Preserve all other values. Count only explicit time, area or café, or game choices toward the minimum. City, capacity and flexible placeholders never count. If none qualify, explain «زمان، جا یا بازی رو مشخص کن. یکی کافیه.»

Use **چند نفر باشیم؟** for total capacity including the host. Ask **الان چند نفریم؟** separately for existing players. Preview the resulting open seats, unsettled details and price conditions before publication. Test long English titles in RTL, keyboard access and returning from phone verification with the draft intact.

### Discover games with an empty shelf

Search روت or Root from همه بازی‌ها. Choose دارمش without subscribing to alerts. Add دلم می‌خواد بازی کنم independently. With zero tables offer میز بچین with the game and city prefilled. Distinguish zero matches from filters hiding available tables.

## Moderated pilot script

Give each prompt without naming controls. Observe the first tap, any help needed and the final explanation. Record results per participant without collecting phone numbers.

| Prompt | Pass signal |
| --- | --- |
| امشب می‌خوای بازی کنی و هیچ هزینه‌ای ندی. کدوم قرار رو انتخاب می‌کنی؟ | Recognizes compulsory café spending and finds a genuinely free option. |
| فقط می‌دونی امشب آزادی. یه قرار بذار. | Finds editable phrases and publishes with no fabricated game or venue. |
| تو و دو تا دوستت می‌خواین چهار نفری بازی کنین. | Preview shows exactly one open seat. |
| روت رو نداری ولی دوست داری بازی کنی. اگه میزی نبود چی کار می‌کنی؟ | Finds the game without owning it and starts a prefilled table. |
| از لینک تلگرام درخواست دادی. چه چیزی قطعی شده؟ | Distinguishes pending approval, seat confirmation and café booking. |

Next, prototype the list, table detail and editable draft first. Review any false seat confirmation or misleading price before adding visual polish. Track unresolved decisions in the [pilot log](pilot.md).
