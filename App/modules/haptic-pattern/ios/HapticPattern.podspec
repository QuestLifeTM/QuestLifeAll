Pod::Spec.new do |s|
  s.name           = 'HapticPattern'
  s.version        = '1.0.0'
  s.summary        = 'Plays Core Haptics patterns that last longer than a single tap.'
  s.description    = 'expo-haptics only offers single taps. This module plays a whole Core Haptics pattern, with rumbles that grow and fade.'
  s.author         = 'QuestLife'
  s.homepage       = 'https://github.com/QuestLifeTM/QuestLifeAll'
  s.license        = { :type => 'UNLICENSED' }
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { :git => 'https://github.com/QuestLifeTM/QuestLifeAll.git' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'CoreHaptics'

  s.source_files = '**/*.{h,m,swift}'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
