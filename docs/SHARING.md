# One list on both phones

Both phones keep their own full list and work with no signal. When there is signal, each sends its changes to a free database that belongs to you, and picks up the other's. You set it up once, on one phone. The other phone needs no account, only an invite.

## Set it up (about ten minutes, once)

A computer is easiest for steps 1 and 2.

1. **Make a free project.** Go to [supabase.com](https://supabase.com), sign up, and make a new project. Any name and region will do. It asks for a database password: let it make one. Purrventory never needs it.
2. **Run the setup script.** In the project, open **SQL Editor**, paste all of [`sharing.sql`](sharing.sql) and press **Run**. In the app, Cats › Set up sharing › **Copy the script** copies the same text. Running it twice does no harm.
3. **Paste two things into the app.** Press **Connect** at the top of the project. On the phone that has your list, open Cats › **Set up sharing** and paste the project's address (`https://….supabase.co`) and its **publishable** key (`sb_publishable_…`). Never use the secret key: the app refuses it.
4. Press **Start sharing**, then **Send the invite** to the other phone.

On the other phone, open the invite, press **Join** and type your name. The first phone's cat stays with the first phone. Whatever it already had joins the shared list, and places and cats with the same names become one.

**iPhone:** the Home Screen app keeps a list of its own, and a tapped link always opens in Safari. So tap the invite, then **Share** › **Add to Home Screen** while that page is open, and join from the new icon: the invite is already in it. If it asks for the invite, paste it. Joined in Safari already? Cats › **Make the icon** takes the shared list along.

## Whose phone is it

A cat's name and colour are shared: change them on one phone and they change on both. Which cat a phone is, is its own. If both phones are the same cat, Home and Cats say so: tap **I'm someone else** on one of them, or give the cat a new name there, and that phone gets a cat of its own. What was done on it goes along.

## The invite

Anyone who has it can see and change your list, so send it only to the other phone. You can get it again under Cats › **Invite the other phone**. The secret part comes after the `#` in the link, which browsers never send to a server.

## What is stored

- Scrambled (AES-256-GCM, with a key made from the invite): food, places, names, the shopping list and the history. Supabase can't read any of it.
- Not scrambled: how many rows there are, their random ids and kind (food, place, cat…), which phone sent them, and in what order.
- Each phone's own settings, such as colours and sounds, are not sent. Which cat each phone is, is sent (scrambled), so that two phones don't end up as one.

## After a week unused

Supabase puts a free project to sleep when nobody uses it for about a week. Both phones keep working with their own lists. The Cats tab says the free database is asleep, or that there is no answer. Open the project on the Supabase website and wake it there. The phones catch up by themselves.

## Start over

- **The shared copy was cleared by accident:** on either phone, Cats › **Send my list again**. The same invite goes on working.
- **The invite reached someone it shouldn't:** press **Stop sharing** on both phones. In the SQL Editor run

  ```sql
  truncate purr.household, purr.slots;
  ```

  Always clear both together, as this line does. Then press **Set up sharing** on one phone, with the same address and key, and send the new invite. The old one no longer opens anything.

## Remove everything

1. Cats › **Stop sharing** on both phones. Each keeps its list.
2. Delete the project on the Supabase website (Project Settings). That removes the stored copy for good.

## A copy of your own

Sharing is not a backup: what is thrown out on one phone goes on both. Cats › **Save a copy** makes a file with the whole list. **Bring back a copy** adds what is missing and never removes anything.
