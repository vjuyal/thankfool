# Stitch screen map

Source: Stitch project `7598478798967193786` (`Thankfool Community Mobile Concept`). The eight screens prefixed `OLD ·` are superseded, and `Welcome · Hindi` is intentionally skipped. Each linked HTML file is the verbatim Stitch export used as the visual reference.

| Stitch screen                                                                                        | Expo Router route                        | Slice                              |
| ---------------------------------------------------------------------------------------------------- | ---------------------------------------- | ---------------------------------- |
| [Near you (Warm Espresso & Honey)](../design/stitch/near-you-warm-espresso-and-honey.html)           | `/search?view=list`                      | 4 — nearby                         |
| [Near you (Map · Warm Espresso & Honey)](../design/stitch/near-you-map-warm-espresso-and-honey.html) | `/search?view=map`                       | 4 — nearby                         |
| [Welcome (Warm Espresso & Honey)](../design/stitch/welcome-warm-espresso-and-honey.html)             | `/welcome`                               | 1 — setup and login                |
| [Onboarding · Phone](../design/stitch/onboarding-phone.html)                                         | `/phone`                                 | 1 — setup and login                |
| [Onboarding · Code](../design/stitch/onboarding-code.html)                                           | `/code`                                  | 1 — setup and login                |
| [Onboarding · Selfie](../design/stitch/onboarding-selfie.html)                                       | `/onboarding/selfie`                     | 2 — profile and selfie             |
| [Onboarding · Tick Pending](../design/stitch/onboarding-tick-pending.html)                           | `/onboarding/tick-pending`               | 2 — profile and selfie             |
| [Give Detail (Warm Espresso & Honey)](../design/stitch/give-detail-warm-espresso-and-honey.html)     | `/detail/[id]?kind=give`                 | 3 — post                           |
| [Need Detail](../design/stitch/need-detail.html)                                                     | `/detail/[id]?kind=need`                 | 3 — post                           |
| [Post a Give (Warm Espresso & Honey)](../design/stitch/post-a-give-warm-espresso-and-honey.html)     | `/post/give`                             | 3 — post                           |
| [Post a Need](../design/stitch/post-a-need.html)                                                     | `/post/need`                             | 3 — post                           |
| [Give Posted (Live)](../design/stitch/give-posted-live.html)                                         | `/post/give/posted`                      | 3 — post                           |
| [My Posts](../design/stitch/my-posts.html)                                                           | `/posts`                                 | 3 — post                           |
| [Chats](../design/stitch/chats.html)                                                                 | `/chat`                                  | 5 — chat                           |
| [Chat Thread (Warm Espresso & Honey)](../design/stitch/chat-thread-warm-espresso-and-honey.html)     | `/chat/[id]`                             | 5 — chat                           |
| [Your Profile](../design/stitch/your-profile.html)                                                   | `/profile`                               | 2 — profile and selfie             |
| [Settings](../design/stitch/settings.html)                                                           | `/settings`                              | 2 — profile and selfie             |
| [Need Posted (In Review)](../design/stitch/need-posted-in-review.html)                               | `/post/need/in-review`                   | 3 — post                           |
| [Near you · Browse Only](../design/stitch/near-you-browse-only.html)                                 | `/search?mode=browse-only`               | 4 — nearby                         |
| [Give Detail · Picked Up](../design/stitch/give-detail-picked-up.html)                               | `/detail/[id]?state=picked-up`           | 6 — pickup and expiry              |
| [Near you · Empty](../design/stitch/near-you-empty.html)                                             | `/search?state=empty`                    | 9 — polish                         |
| [Near you · Offline](../design/stitch/near-you-offline.html)                                         | `/search?state=offline`                  | 9 — polish                         |
| [Near you · Location Off](../design/stitch/near-you-location-off.html)                               | `/search?state=location-off`             | 9 — polish                         |
| [Report a Post](../design/stitch/report-a-post.html)                                                 | `/report/post/[id]`                      | 8 — report, block, and review list |
| [Block Neighbour](../design/stitch/block-neighbour.html)                                             | `/block/[id]`                            | 8 — report, block, and review list |
| [Safety · Meeting Tips](../design/stitch/safety-meeting-tips.html)                                   | `/safety/meeting-tips`                   | 8 — report, block, and review list |
| [Safety · Share Exact Spot](../design/stitch/safety-share-exact-spot.html)                           | `/safety/share-exact-spot`               | 8 — report, block, and review list |
| [Notifications Prompt](../design/stitch/notifications-prompt.html)                                   | `/notifications/prompt`                  | 7 — push                           |
| [Notification Settings](../design/stitch/notification-settings.html)                                 | `/notifications/settings`                | 7 — push                           |
| [Other Neighbour Profile](../design/stitch/other-neighbour-profile.html)                             | `/profile/[id]`                          | 2 — profile and selfie             |
| [Admin · Needs Review](../design/stitch/admin-needs-review.html)                                     | `/admin/reviews/needs`                   | 8 — report, block, and review list |
| [Confirm Picked Up](../design/stitch/confirm-picked-up.html)                                         | `/detail/[id]/confirm-pickup`            | 6 — pickup and expiry              |
| [Edit Profile](../design/stitch/edit-profile.html)                                                   | `/profile/edit`                          | 2 — profile and selfie             |
| [Confirm Log Out](../design/stitch/confirm-log-out.html)                                             | `/settings/logout`                       | 2 — profile and selfie             |
| [Post a Give · Step 2 (Where)](../design/stitch/post-a-give-step-2-where.html)                       | `/post/give/where`                       | 3 — post                           |
| [Post a Give · Step 3 (Preview)](../design/stitch/post-a-give-step-3-preview.html)                   | `/post/give/preview`                     | 3 — post                           |
| [Near you · Needs Empty](../design/stitch/near-you-needs-empty.html)                                 | `/search?state=needs-empty`              | 9 — polish                         |
| [Empty State · My Posts](../design/stitch/empty-state-my-posts.html)                                 | `/posts?state=empty`                     | 9 — polish                         |
| [Empty State · Chats](../design/stitch/empty-state-chats.html)                                       | `/chat?state=empty`                      | 9 — polish                         |
| [Near you · Loading](../design/stitch/near-you-loading.html)                                         | `/search?state=loading`                  | 9 — polish                         |
| [Error State](../design/stitch/error-state.html)                                                     | `/search?state=error`                    | 9 — polish                         |
| [Admin · Selfies to Check](../design/stitch/admin-selfies-to-check.html)                             | `/admin/reviews/selfies`                 | 8 — report, block, and review list |
| [Admin · Reports](../design/stitch/admin-reports.html)                                               | `/admin/reports`                         | 8 — report, block, and review list |
| [Confirm Delete Account](../design/stitch/confirm-delete-account.html)                               | `/settings/delete-account`               | 2 — profile and selfie             |
| [Give Detail · Browse Only](../design/stitch/give-detail-browse-only.html)                           | `/detail/[id]?mode=browse-only`          | 4 — nearby                         |
| [Lock-Screen Push Notifications](../design/stitch/lock-screen-push-notifications.html)               | `/notifications/preview`                 | 7 — push                           |
| [Onboarding · Age and Terms](../design/stitch/onboarding-age-and-terms.html)                         | `/onboarding/age-and-terms`              | 1 — setup and login                |
| [Onboarding · Code Wrong or Expired](../design/stitch/onboarding-code-wrong-or-expired.html)         | `/code?state=invalid`                    | 1 — setup and login                |
| [Onboarding · Camera Permission Denied](../design/stitch/onboarding-camera-permission-denied.html)   | `/onboarding/selfie?state=camera-denied` | 2 — profile and selfie             |
| [Onboarding · Selfie Rejected](../design/stitch/onboarding-selfie-rejected.html)                     | `/onboarding/selfie?state=rejected`      | 2 — profile and selfie             |
| [My Give Detail](../design/stitch/my-give-detail.html)                                               | `/posts/[id]`                            | 3 — post                           |
| [Chat · Message Failed](../design/stitch/chat-message-failed.html)                                   | `/chat/[id]?state=message-failed`        | 5 — chat                           |
| [Onboarding · Location Explainer](../design/stitch/onboarding-location-explainer.html)               | `/onboarding/location`                   | 1 — setup and login                |
| [Onboarding · Code Not Arriving](../design/stitch/onboarding-code-not-arriving.html)                 | `/code/help`                             | 1 — setup and login                |
| [Onboarding · Selfie Reason](../design/stitch/onboarding-selfie-reason.html)                         | `/onboarding/selfie/reason`              | 2 — profile and selfie             |
| [Onboarding · Selfie Failed Twice](../design/stitch/onboarding-selfie-failed-twice.html)             | `/onboarding/selfie?state=failed-twice`  | 2 — profile and selfie             |
| [Near you · Browse First](../design/stitch/near-you-browse-first.html)                               | `/search?mode=browse-first`              | 4 — nearby                         |
| [Near you · First-run Tip](../design/stitch/near-you-first-run-tip.html)                             | `/search?tip=first-run`                  | 4 — nearby                         |
| [Near you · Change Area](../design/stitch/near-you-change-area.html)                                 | `/search/change-area`                    | 4 — nearby                         |
| [Give Detail · Reserved](../design/stitch/give-detail-reserved.html)                                 | `/detail/[id]?state=reserved`            | 6 — pickup and expiry              |
| [Confirm Delete Post](../design/stitch/confirm-delete-post.html)                                     | `/posts/[id]/delete`                     | 3 — post                           |
| [Post Rejected](../design/stitch/post-rejected.html)                                                 | `/posts/[id]?state=rejected`             | 3 — post                           |
| [Still Available? · Expiry Prompt](../design/stitch/still-available-expiry-prompt.html)              | `/posts/[id]/renew`                      | 6 — pickup and expiry              |
| [Chat · Didn't Show](../design/stitch/chat-didnt-show.html)                                          | `/chat/[id]?state=didnt-show`            | 6 — pickup and expiry              |
| [Thank You · After Pickup](../design/stitch/thank-you-after-pickup.html)                             | `/detail/[id]/thank-you`                 | 6 — pickup and expiry              |
| [Near you · Auto-widened](../design/stitch/near-you-auto-widened.html)                               | `/search?area=auto-widened`              | 4 — nearby                         |
| [Need Posted · No Replies Yet](../design/stitch/need-posted-no-replies-yet.html)                     | `/posts/[id]?state=no-replies`           | 3 — post                           |
| [Safety · I Feel Unsafe](../design/stitch/safety-i-feel-unsafe.html)                                 | `/safety/unsafe`                         | 8 — report, block, and review list |
| [Report · Outcome Notice](../design/stitch/report-outcome-notice.html)                               | `/report/outcome`                        | 8 — report, block, and review list |
| [Tick Explainer](../design/stitch/tick-explainer.html)                                               | `/profile/tick`                          | 2 — profile and selfie             |
